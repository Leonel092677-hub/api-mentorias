import { PartialType } from '@nestjs/swagger';

import { CreateUsuarioDto } from './create-usuario.dto.js';

// El correo identifica a la persona en la institucion: no se cambia por aqui.
export class UpdateUsuarioDto extends PartialType(CreateUsuarioDto) {}
