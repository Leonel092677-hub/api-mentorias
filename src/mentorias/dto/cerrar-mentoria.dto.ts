import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, MaxLength } from 'class-validator';

export class CerrarMentoriaDto {
  @ApiPropertyOptional({ example: 'Se revisaron tres ejercicios de recursividad' })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  notas?: string;
}
