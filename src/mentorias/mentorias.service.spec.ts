import { ConflictException, NotFoundException } from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { EstadoMentoria, RolUsuario } from '../generated/prisma/enums.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { MentoriasService } from './mentorias.service.js';

/// Doble del cliente de Prisma. La transaccion ejecuta la funcion con el
/// mismo doble, que es lo que hace Prisma con el cliente transaccional.
function crearDoble() {
  const tx = {
    usuario: { findFirst: vi.fn() },
    categoria: { findFirst: vi.fn() },
    mentoria: {
      create: vi.fn(),
      updateMany: vi.fn(),
      findUnique: vi.fn(),
      findUniqueOrThrow: vi.fn(),
    },
  };

  const prisma = {
    ...tx,
    $transaction: vi.fn((arg: unknown) =>
      typeof arg === 'function' ? (arg as (t: unknown) => unknown)(tx) : arg,
    ),
  };

  return { prisma, tx };
}

describe('MentoriasService', () => {
  let doble: ReturnType<typeof crearDoble>;
  let service: MentoriasService;

  const dto = {
    estudianteId: 1,
    mentorId: 2,
    categoriaId: 3,
    agendadaPara: new Date('2027-01-15T15:00:00.000Z'),
  };

  beforeEach(() => {
    doble = crearDoble();
    service = new MentoriasService(doble.prisma as unknown as PrismaService);
  });

  function hayPartes() {
    doble.tx.usuario.findFirst
      .mockResolvedValueOnce({ id: 2 })
      .mockResolvedValueOnce({ id: 1 });
    doble.tx.categoria.findFirst.mockResolvedValue({ id: 3 });
  }

  it('agenda una mentoria cuando las tres partes existen', async () => {
    hayPartes();
    doble.tx.mentoria.create.mockResolvedValue({ id: 10 });

    await expect(service.create(dto)).resolves.toEqual({ id: 10 });

    // El mentor se busca exigiendo el rol: un estudiante no puede mentorear.
    expect(doble.tx.usuario.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 2, rol: RolUsuario.MENTOR, activo: true },
      }),
    );
  });

  it('rechaza con 404 si el mentor no existe o no es mentor', async () => {
    doble.tx.usuario.findFirst.mockResolvedValueOnce(null);

    await expect(service.create(dto)).rejects.toBeInstanceOf(NotFoundException);
    expect(doble.tx.mentoria.create).not.toHaveBeenCalled();
  });

  it('rechaza con 404 si la categoria no esta activa', async () => {
    doble.tx.usuario.findFirst
      .mockResolvedValueOnce({ id: 2 })
      .mockResolvedValueOnce({ id: 1 });
    doble.tx.categoria.findFirst.mockResolvedValue(null);

    await expect(service.create(dto)).rejects.toBeInstanceOf(NotFoundException);
    expect(doble.tx.mentoria.create).not.toHaveBeenCalled();
  });

  it('acepta una mentoria pendiente exigiendo el estado en el UPDATE', async () => {
    doble.tx.mentoria.updateMany.mockResolvedValue({ count: 1 });
    doble.tx.mentoria.findUniqueOrThrow.mockResolvedValue({
      id: 10,
      estado: EstadoMentoria.ACEPTADA,
    });

    await expect(service.aceptar(10)).resolves.toMatchObject({
      estado: EstadoMentoria.ACEPTADA,
    });

    // La condicion viaja dentro del UPDATE: sin leer antes de escribir.
    expect(doble.tx.mentoria.updateMany).toHaveBeenCalledWith({
      where: { id: 10, estado: EstadoMentoria.PENDIENTE },
      data: { estado: EstadoMentoria.ACEPTADA },
    });
    expect(doble.tx.mentoria.findUnique).not.toHaveBeenCalled();
  });

  it('devuelve 409 al aceptar una mentoria que ya no esta pendiente', async () => {
    doble.tx.mentoria.updateMany.mockResolvedValue({ count: 0 });
    doble.tx.mentoria.findUnique.mockResolvedValue({ id: 10 });

    await expect(service.aceptar(10)).rejects.toBeInstanceOf(ConflictException);
  });

  it('devuelve 404 al aceptar una mentoria inexistente', async () => {
    doble.tx.mentoria.updateMany.mockResolvedValue({ count: 0 });
    doble.tx.mentoria.findUnique.mockResolvedValue(null);

    await expect(service.aceptar(99)).rejects.toBeInstanceOf(NotFoundException);
  });

  it('cancela tanto una pendiente como una aceptada', async () => {
    doble.tx.mentoria.updateMany.mockResolvedValue({ count: 1 });
    doble.tx.mentoria.findUniqueOrThrow.mockResolvedValue({ id: 10 });

    await service.cancelar(10);

    expect(doble.tx.mentoria.updateMany).toHaveBeenCalledWith({
      where: {
        id: 10,
        estado: {
          in: [EstadoMentoria.PENDIENTE, EstadoMentoria.ACEPTADA],
        },
      },
      data: { estado: EstadoMentoria.CANCELADA },
    });
  });

  it('solo cierra una mentoria que estaba aceptada', async () => {
    doble.tx.mentoria.updateMany.mockResolvedValue({ count: 0 });
    doble.tx.mentoria.findUnique.mockResolvedValue({ id: 10 });

    await expect(service.realizar(10, {})).rejects.toBeInstanceOf(
      ConflictException,
    );
    expect(doble.tx.mentoria.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 10, estado: EstadoMentoria.ACEPTADA },
      }),
    );
  });
});
