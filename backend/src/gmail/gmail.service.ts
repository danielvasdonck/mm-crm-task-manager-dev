import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { google, gmail_v1 } from 'googleapis';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class GmailService {
  constructor(
    private readonly config: ConfigService,
    private readonly prisma: PrismaService,
  ) {}

  private createOAuthClient() {
    return new google.auth.OAuth2(
      this.config.getOrThrow<string>('GOOGLE_CLIENT_ID'),
      this.config.getOrThrow<string>('GOOGLE_CLIENT_SECRET'),
      this.config.getOrThrow<string>('GOOGLE_REDIRECT_URI'),
    );
  }

  getAuthUrl(): string {
    const client = this.createOAuthClient();
    return client.generateAuthUrl({
      access_type: 'offline',
      prompt: 'consent',
      scope: ['https://www.googleapis.com/auth/gmail.readonly'],
    });
  }

  async saveTokensFromCode(code: string) {
    const client = this.createOAuthClient();
    const { tokens } = await client.getToken(code);
    if (!tokens.refresh_token) {
      throw new Error(
        'No refresh token returned. Revoke app access and reconnect.',
      );
    }

    client.setCredentials(tokens);
    const gmail = google.gmail({ version: 'v1', auth: client });
    const profile = await gmail.users.getProfile({ userId: 'me' });

    await this.prisma.gmailSyncState.upsert({
      where: { id: 'default' },
      create: {
        id: 'default',
        refreshToken: tokens.refresh_token,
        email: profile.data.emailAddress ?? null,
      },
      update: {
        refreshToken: tokens.refresh_token,
        email: profile.data.emailAddress ?? null,
      },
    });

    return profile.data.emailAddress;
  }

  async getStatus() {
    const state = await this.prisma.gmailSyncState.findUnique({
      where: { id: 'default' },
    });
    return {
      connected: Boolean(state?.refreshToken),
      email: state?.email ?? null,
      lastSyncedAt: state?.lastSyncedAt ?? null,
    };
  }

  async getAuthenticatedGmail(): Promise<gmail_v1.Gmail> {
    const state = await this.prisma.gmailSyncState.findUnique({
      where: { id: 'default' },
    });
    if (!state?.refreshToken) {
      throw new Error('Gmail not connected. Visit /api/v1/gmail/auth first.');
    }

    const client = this.createOAuthClient();
    client.setCredentials({ refresh_token: state.refreshToken });
    return google.gmail({ version: 'v1', auth: client });
  }

  async markSynced() {
    await this.prisma.gmailSyncState.update({
      where: { id: 'default' },
      data: { lastSyncedAt: new Date() },
    });
  }
}
