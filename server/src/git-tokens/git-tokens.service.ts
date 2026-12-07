import {
  HttpException,
  HttpStatus,
  Injectable,
  Logger,
} from '@nestjs/common';
import { PrismaClient } from '@prisma/client';
import { Octokit } from '@octokit/core';
import { RepoService } from '../repo/repo.service';

export interface IGitToken {
  id: string;
  provider: string;
  name: string;
  token: string; // masked
  createdAt: Date;
  updatedAt: Date;
}

@Injectable()
export class GitTokensService {
  private readonly prisma = new PrismaClient();
  private readonly logger = new Logger(GitTokensService.name);

  constructor(private repoService: RepoService) {}

  private mask(token: string): string {
    if (!token || token.length <= 4) {
      return '****';
    }
    return '****' + token.slice(-4);
  }

  private toMasked(row: {
    id: string;
    provider: string;
    name: string;
    token: string;
    createdAt: Date;
    updatedAt: Date;
  }): IGitToken {
    return {
      id: row.id,
      provider: row.provider,
      name: row.name,
      token: this.mask(row.token),
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
    };
  }

  async findAll(): Promise<IGitToken[]> {
    const rows = await this.prisma.gitToken.findMany({
      orderBy: { createdAt: 'asc' },
    });
    return rows.map((row) => this.toMasked(row));
  }

  async create(data: {
    provider?: string;
    name: string;
    token: string;
  }): Promise<IGitToken> {
    const provider = (data.provider || 'github').toLowerCase();
    if (provider !== 'github') {
      throw new HttpException(
        'unsupported provider: ' + provider,
        HttpStatus.BAD_REQUEST,
      );
    }
    if (!data.name || !data.token) {
      throw new HttpException(
        'name and token are required',
        HttpStatus.BAD_REQUEST,
      );
    }

    await this.validateGithubToken(data.token);

    const created = await this.prisma.gitToken.create({
      data: {
        provider: provider,
        name: data.name,
        token: data.token,
      },
    });

    await this.repoService.refreshGithubTokens();
    this.logger.log(`Added github token "${data.name}"`);
    return this.toMasked(created);
  }

  async delete(id: string): Promise<{ ok: boolean }> {
    try {
      await this.prisma.gitToken.delete({ where: { id: id } });
    } catch (_error) {
      throw new HttpException('token not found', HttpStatus.NOT_FOUND);
    }
    await this.repoService.refreshGithubTokens();
    this.logger.log(`Deleted github token ${id}`);
    return { ok: true };
  }

  private async validateGithubToken(token: string): Promise<void> {
    const baseUrl =
      (process.env.GITHUB_BASEURL as string) || 'https://api.github.com';
    const octokit = new Octokit({ auth: token, baseUrl: baseUrl });
    try {
      await octokit.request('GET /user');
    } catch (error) {
      throw new HttpException(
        'token validation failed: ' + error.message,
        HttpStatus.BAD_REQUEST,
      );
    }
  }
}
