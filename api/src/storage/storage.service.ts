import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { S3Client, PutObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';

@Injectable()
export class StorageService {
  private readonly uploadClient: S3Client;   // operações internas
  private readonly signingClient: S3Client;  // geração de presigned URLs (endpoint acessível pelo cliente)
  private readonly bucket: string;
  private readonly region: string;
  private readonly basePublicUrl: string;

  constructor(private readonly config: ConfigService) {
    const internalEndpoint = config.get<string>('S3_ENDPOINT');
    const publicEndpoint = config.get<string>('S3_PUBLIC_ENDPOINT', internalEndpoint ?? '');
    const region = config.get('S3_REGION', 'us-east-1');
    const credentials = {
      accessKeyId: config.getOrThrow('S3_ACCESS_KEY'),
      secretAccessKey: config.getOrThrow('S3_SECRET_KEY'),
    };

    const isCustomEndpoint = !!internalEndpoint;

    // Em produção (AWS real) ambos os clientes são idênticos; sem endpoint customizado
    this.uploadClient = new S3Client({
      region,
      credentials,
      ...(isCustomEndpoint ? { endpoint: internalEndpoint, forcePathStyle: true } : {}),
    });

    this.signingClient = new S3Client({
      region,
      credentials,
      ...(isCustomEndpoint ? { endpoint: publicEndpoint, forcePathStyle: true } : {}),
    });

    this.bucket = config.getOrThrow('S3_BUCKET');
    this.region = region;

    // URL base pública das assets já enviadas
    this.basePublicUrl = isCustomEndpoint
      ? `${publicEndpoint}/${this.bucket}`
      : `https://${this.bucket}.s3.${region}.amazonaws.com`;
  }

  async getPresignedUploadUrl(key: string, contentType: string): Promise<{ uploadUrl: string; publicUrl: string }> {
    const command = new PutObjectCommand({
      Bucket: this.bucket,
      Key: key,
      ContentType: contentType,
    });

    const uploadUrl = await getSignedUrl(this.signingClient, command, { expiresIn: 300 });
    const publicUrl = `${this.basePublicUrl}/${key}`;

    return { uploadUrl, publicUrl };
  }
}
