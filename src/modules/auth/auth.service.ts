import { AuthRepository } from './auth.repository';
import { hashPassword, verifyPassword } from '@/utils/hash';
import { signAccessToken, signRefreshToken } from '@/utils/jwt';
import { randomUUID } from "crypto";
import dayjs from "dayjs";
import { prisma } from "@/config/prisma";
import { MailService } from '@/services/mail.service';
import { BadRequestError, ConflictError, NotFoundError, UnauthorizedError } from '@/errors';
import { ErrorCodes } from '@/shared/error-codes';
import { generateDeviceFingerprint } from '@/utils/device-fingerprint';

type RegisterDto = {
  firstName: string;
  lastName: string;
  email: string;
  password: string;
  role: "FREELANCER" | "CLIENT" | "SERVICE_PROVIDER";
  clientType?: "INDIVIDUAL" | "COMPANY";
};

export class AuthService {
  private repo = new AuthRepository();
  constructor(private readonly mailer: MailService) { }

  async register(dto: RegisterDto, meta: {
    ip?: string;
    userAgent?: string;
  }) {
    const existing = await this.repo.findUserByEmail(dto.email);
    if (existing) {
      throw new ConflictError(
        'Email already registered',
        ErrorCodes.EMAIL_EXISTS
      );
    }

    if (dto.role === 'CLIENT' && !dto.clientType) {
      throw new BadRequestError(
        'clientType is required for CLIENT',
        ErrorCodes.BAD_REQUEST
      );
    }

    const hashedPassword = await hashPassword(dto.password);

    const emailVerifyToken = randomUUID();
    const refreshToken = randomUUID();

    const sessionExpiry = dayjs().add(30, "days").toDate();
    const emailVerifyExpiry = dayjs().add(24, "hours").toDate();

    const user = await prisma.$transaction(async (tx) => {
      const createdUser = await tx.user.create({
        data: {
          firstName: dto.firstName,
          lastName: dto.lastName,
          email: dto.email,
          password: hashedPassword,
          role: dto.role,
          emailVerified: false,

          // 1️⃣ PROFILE
          profile: {
            create: {
              clientType: dto.role === "CLIENT" ? dto.clientType : null,
            },
          },

          // 2️⃣ WALLET
          wallet: {
            create: {
              balance: 0,
              currency: "INR",
            },
          },

          // 3️⃣ EMAIL VERIFY TOKEN
          tokens: {
            create: {
              token: emailVerifyToken,
              type: "EMAIL_VERIFY",
              expiresAt: emailVerifyExpiry,
            },
          },

          // 4️⃣ AUTH AUDIT LOG
          auditLogs: {
            create: {
              event: "REGISTER",
              ipAddress: meta.ip,
              userAgent: meta.userAgent,
            },
          },

          // 5️⃣ SESSION (AUTO LOGIN)
          sessions: {
            create: {
              refreshToken,
              ipAddress: meta.ip,
              userAgent: meta.userAgent,
              expiresAt: sessionExpiry,
            },
          },
        },

        include: {
          profile: true,
          company: true,
          wallet: true,
        },
      });

      return createdUser;
    });

    // 🔐 SEND EMAIL (outside transaction)
    const verifyUrl = `${process.env.APP_URL}/api/v1/auth/verify-email?token=${emailVerifyToken}`;

    await this.mailer.sendEmail({
      to: user.email!,
      subject: "Verify your email",
      template: "verify-email",
      variables: {
        firstName: user.firstName,
        verifyUrl,
      },
    });

    // 🚫 NEVER expose password
    const { password, ...safeUser } = user;

    return {
      user: safeUser,
      refreshToken,
      emailVerifyToken,
    };
  }

  async verifyEmail(token: string) {
    const verificationToken = await prisma.token.findUnique({
      where: { token },
      include: { user: true },
    });

    if (!verificationToken) {
      throw new BadRequestError(
        'Invalid verification token',
        ErrorCodes.INVALID_TOKEN
      );
    }

    if (verificationToken.type !== 'EMAIL_VERIFY') {
      throw new BadRequestError(
        'Invalid token type',
        ErrorCodes.INVALID_TOKEN_TYPE
      );
    }

    if (verificationToken.usedAt) {
      throw new BadRequestError(
        'Token already used',
        ErrorCodes.TOKEN_USED
      );
    }

    if (dayjs().isAfter(verificationToken.expiresAt)) {
      throw new BadRequestError(
        'Verification token expired',
        ErrorCodes.TOKEN_EXPIRED
      );
    }

    await prisma.$transaction(async (tx) => {
      // 1️⃣ Mark email as verified
      await tx.user.update({
        where: { id: verificationToken.userId },
        data: {
          emailVerified: true,
        },
      });

      // 2️⃣ Mark token as used
      await tx.token.update({
        where: { id: verificationToken.id },
        data: {
          usedAt: new Date(),
        },
      });

      // 3️⃣ Audit log
      await tx.authAuditLog.create({
        data: {
          userId: verificationToken.userId,
          event: "EMAIL_VERIFIED",
        },
      });
    });
  }

  async resendVerificationEmail(userId: string): Promise<void> {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        email: true,
        emailVerified: true,
        firstName: true,
      },
    });

    if (!user || !user.email) {
      throw new NotFoundError(
        'User not found',
        ErrorCodes.USER_NOT_FOUND
      );
    }

    if (user.emailVerified) {
      throw new BadRequestError(
        'Email already verified',
        ErrorCodes.EMAIL_ALREADY_VERIFIED
      );
    }

    // 1️⃣ Invalidate previous unused EMAIL_VERIFY tokens
    await prisma.token.updateMany({
      where: {
        userId,
        type: 'EMAIL_VERIFY',
        usedAt: null,
      },
      data: {
        usedAt: new Date(),
      },
    });

    // 2️⃣ Create new verification token
    const token = randomUUID();
    const expiresAt = dayjs().add(24, 'hours').toDate();

    await prisma.$transaction(async (tx) => {
      await tx.token.create({
        data: {
          userId,
          token,
          type: 'EMAIL_VERIFY',
          expiresAt,
        },
      });

      // 3️⃣ Audit log
      await tx.authAuditLog.create({
        data: {
          userId,
          event: 'EMAIL_VERIFICATION_RESENT',
        },
      });
    });

    // 4️⃣ Send email (outside transaction)
    const verifyUrl = `${process.env.APP_URL}/api/v1/auth/verify-email?token=${token}`;

    await this.mailer.sendEmail({
      to: user.email,
      subject: 'Verify your email',
      template: 'verify-email',
      variables: {
        firstName: user.firstName,
        verifyUrl,
      },
    });
  }

  async login(
    email: string,
    password: string,
    userAgent: string | undefined,
    ip: string | undefined,
    headers: {
    'accept-language'?: string;
    'sec-ch-ua-platform'?: string;
  }
  ) {
    const user = await this.repo.findUserByEmail(email);

    if (!user || !user.password) {
      throw new UnauthorizedError(
        'Invalid email or password',
        ErrorCodes.INVALID_CREDENTIALS
      );
    }

    if (!user.emailVerified) {
      throw new UnauthorizedError(
        'Please verify your email before logging in',
        ErrorCodes.EMAIL_NOT_VERIFIED
      );
    }

    const valid = await verifyPassword(user.password, password);
    if (!valid) {
      throw new UnauthorizedError(
        'Invalid email or password',
        ErrorCodes.INVALID_CREDENTIALS
      );
    }

    const accessToken = signAccessToken({
      sub: user.id,
      role: user.role,
    });

    const refreshToken = signRefreshToken({
      sub: user.id,
      role: user.role,
    });

    const fingerprint = generateDeviceFingerprint({
    headers: {
      'user-agent': userAgent,
      'accept-language': headers['accept-language'],
      'sec-ch-ua-platform': headers['sec-ch-ua-platform'],
    },
    ip,
  });


    await prisma.$transaction(async (tx) => {
      // 1️⃣ Upsert device
      await tx.device.upsert({
        where: {
          userId_fingerprint: {
            userId: user.id,
            fingerprint,
          },
        },
        update: {
          lastUsedAt: new Date(),
        },
        create: {
          userId: user.id,
          fingerprint,
        },
      });

      // 2️⃣ Create session
      await tx.session.create({
        data: {
          userId: user.id,
          refreshToken,
          ipAddress: ip,
          userAgent,
          expiresAt: dayjs().add(30, 'days').toDate(),
        },
      });

      // 3️⃣ Audit log
      await tx.authAuditLog.create({
        data: {
          userId: user.id,
          event: 'LOGIN',
          metadata: {
            fingerprint,
            ip,
            userAgent,
          },
        },
      });
    });

    return { accessToken, refreshToken };
  }

  async getMe(userId: string) {
    const user = await this.repo.findUserById(userId);
    if (!user) {
      throw new NotFoundError(
        'User not found',
        ErrorCodes.USER_NOT_FOUND
      );
    }

    const { password, ...safeUser } = user;
    return safeUser;
  }

  async getSessions(userId: string) {
    return this.repo.getSessions(userId);
  }
}
