import type { UserRepository } from "../../application/ports/UserRepository.js";
import { User } from "../../domain/user/User.js";
import type { UserRole } from "../../domain/user/User.js";
import type { PrismaClient } from "../../generated/prisma/client.js";

/**
 * User persistence stays separate from workflow persistence so auth changes do
 * not leak into request repositories.
 */
export class PrismaUserRepository implements UserRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async create(input: {
    id: string;
    email: string;
    passwordHash: string;
    displayName?: string | null;
    language?: "ja" | "en";
    teamId?: string;
    role?: UserRole;
    isActive?: boolean;
  }): Promise<User> {
    const record = await this.prisma.userRecord.create({
      data: input
    });

    return this.toDomain(record);
  }

  async updateProfile(input: {
    id: string;
    displayName?: string | null;
    language?: "ja" | "en";
    teamId?: string;
    role?: UserRole;
    isActive?: boolean;
  }): Promise<User> {
    const record = await this.prisma.userRecord.update({
      where: { id: input.id },
      data: {
        displayName: input.displayName,
        language: input.language,
        teamId: input.teamId,
        role: input.role,
        isActive: input.isActive
      }
    });

    return this.toDomain(record);
  }

  async updatePassword(input: { id: string; passwordHash: string }): Promise<User> {
    const record = await this.prisma.userRecord.update({
      where: { id: input.id },
      data: {
        passwordHash: input.passwordHash,
        sessionVersion: { increment: 1 }
      }
    });

    return this.toDomain(record);
  }

  async findByEmail(email: string): Promise<User | null> {
    const record = await this.prisma.userRecord.findUnique({ where: { email } });
    return record ? this.toDomain(record) : null;
  }

  async findById(id: string): Promise<User | null> {
    const record = await this.prisma.userRecord.findUnique({ where: { id } });
    return record ? this.toDomain(record) : null;
  }

  async list(): Promise<User[]> {
    const records = await this.prisma.userRecord.findMany({
      orderBy: {
        createdAt: "desc"
      }
    });

    return records.map((record) => this.toDomain(record));
  }

  private toDomain(record: {
    id: string;
    email: string;
    passwordHash: string;
    sessionVersion: number;
    displayName: string | null;
    language: string;
    teamId: string;
    role: string;
    isActive: boolean;
    createdAt: Date;
    updatedAt: Date;
  }): User {
    return new User(record);
  }
}
