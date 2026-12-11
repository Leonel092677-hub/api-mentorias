import { Module } from '@nestjs/common';

import { MentoriasController } from './mentorias.controller.js';
import { MentoriasService } from './mentorias.service.js';

@Module({
  controllers: [MentoriasController],
  providers: [MentoriasService],
})
export class MentoriasModule {}
