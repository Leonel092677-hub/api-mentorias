import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, MaxLength, MinLength } from 'class-validator';

export class CreateCategoriaDto {
  @ApiProperty({ example: 'Programacion' })
  @IsString()
  @MinLength(3)
  @MaxLength(80)
  nombre: string;

  @ApiPropertyOptional({ example: 'Algoritmos, estructuras de datos y lenguajes' })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  descripcion?: string;
}
