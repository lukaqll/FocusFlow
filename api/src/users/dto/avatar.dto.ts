import { ApiProperty } from '@nestjs/swagger';
import { IsString, Matches } from 'class-validator';

export class AvatarDto {
  @ApiProperty({ example: 'image/jpeg', description: 'MIME type da imagem (image/jpeg ou image/png)' })
  @IsString()
  @Matches(/^image\/(jpeg|png|webp)$/, { message: 'contentType deve ser image/jpeg, image/png ou image/webp' })
  contentType: string;
}
