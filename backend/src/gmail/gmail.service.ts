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
      scope: [
        'https://www.googleapis.com/auth/gmail.readonly',
        'https://www.googleapis.com/auth/drive.readonly',
      ],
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
    const client = await this.getAuthenticatedOAuthClient();
    return google.gmail({ version: 'v1', auth: client });
  }

  private async getAuthenticatedOAuthClient() {
    const state = await this.prisma.gmailSyncState.findUnique({
      where: { id: 'default' },
    });
    if (!state?.refreshToken) {
      throw new Error('Google account not connected. Visit /api/v1/gmail/auth first.');
    }

    const client = this.createOAuthClient();
    client.setCredentials({ refresh_token: state.refreshToken });
    return client;
  }

  async getDriveFilePreview(fileId: string, resourceKey?: string) {
    const client = await this.getAuthenticatedOAuthClient();
    const drive = google.drive({ version: 'v3', auth: client });
    const resource = await drive.files.get(
      {
        fileId,
        fields: 'id,name,mimeType,description,modifiedTime,thumbnailLink',
        supportsAllDrives: true,
      },
      resourceKey
        ? { headers: { 'X-Goog-Drive-Resource-Keys': `${fileId}/${resourceKey}` } }
        : undefined,
    );
    const { token } = await client.getAccessToken();

    return {
      name: resource.data.name ?? null,
      mimeType: resource.data.mimeType ?? null,
      description: resource.data.description ?? null,
      modifiedTime: resource.data.modifiedTime ?? null,
      thumbnailDataUrl: await this.fetchDriveThumbnail(
        resource.data.thumbnailLink,
        token,
      ),
    };
  }

  private async fetchDriveThumbnail(
    thumbnailLink: string | null | undefined,
    accessToken: string | null | undefined,
  ): Promise<string | null> {
    if (!thumbnailLink || !accessToken) return null;

    let url: URL;
    try {
      url = new URL(thumbnailLink);
    } catch {
      return null;
    }
    const isGoogleHost =
      url.protocol === 'https:' &&
      (url.hostname === 'drive.google.com' ||
        url.hostname === 'googleusercontent.com' ||
        url.hostname.endsWith('.googleusercontent.com'));
    if (!isGoogleHost) return null;

    try {
      const response = await fetch(url, {
        headers: { Authorization: `Bearer ${accessToken}` },
        signal: AbortSignal.timeout(7000),
      });
      if (!response.ok) return null;

      const contentType = response.headers
        .get('content-type')
        ?.split(';', 1)[0]
        ?.trim();
      if (!contentType || !['image/jpeg', 'image/png', 'image/webp', 'image/gif'].includes(contentType)) {
        return null;
      }

      const contentLength = Number(response.headers.get('content-length'));
      const maximumThumbnailSize = 750_000;
      if (Number.isFinite(contentLength) && contentLength > maximumThumbnailSize) {
        return null;
      }

      const image = Buffer.from(await response.arrayBuffer());
      if (image.length > maximumThumbnailSize) return null;
      return `data:${contentType};base64,${image.toString('base64')}`;
    } catch {
      return null;
    }
  }

  async markSynced() {
    await this.prisma.gmailSyncState.update({
      where: { id: 'default' },
      data: { lastSyncedAt: new Date() },
    });
  }
}
