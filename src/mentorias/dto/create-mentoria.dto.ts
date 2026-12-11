import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsDate, IsInt, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';

/// Lo que el cliente puede enviar al agendar. No hay campo de estado:
/// toda mentoria nace PENDIENTE y avanza por sus propias rutas.
export class CreateMentoriaDto {
  @ApiProperty({ example: 3 })
  @IsInt()
  @Min(1)
  estudianteId: number;

  @ApiProperty({ example: 7 })
  @IsInt()
  @Min(1)
  mentorId: number;

  @ApiProperty({ example: 2 })
  @IsInt()
  @Min(1)
  categoriaId: number;

  @ApiProperty({ example: '2027-01-15T15:00:00.000Z' })
  @Type(() => Date)
  @IsDate({ message: 'agendadaPara debe ser una fecha valida en formato ISO' })
  agendadaPara: Date;

  @ApiPropertyOptional({ default: 60, maximum: 480 })
  @IsOptional()
  @IsInt()
  @Min(15)
  @Max(480)
  duracionMin?: number;

  @ApiPropertyOptional({ example: 'Dudas sobre recursividad' })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  notas?: string;
}
