import { NotFoundException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';

import { AdoptionController } from './adoption.controller.js';

const buildController = (enableAdoption: boolean) => {
  const adoptionService = {
    findAll: vi.fn().mockResolvedValue([{ id: 'PET-0001' }]),
    findOne: vi.fn().mockResolvedValue({ id: 'PET-0001' }),
  };
  const configService = {
    getOrThrow: vi.fn().mockReturnValue(enableAdoption),
  };

  return {
    controller: new AdoptionController(
      adoptionService as never,
      configService as never,
    ),
    adoptionService,
  };
};

describe('AdoptionController', () => {
  it('blocks list requests when adoption is disabled', () => {
    const { controller, adoptionService } = buildController(false);

    expect(() => controller.findAll()).toThrow(NotFoundException);
    expect(adoptionService.findAll).not.toHaveBeenCalled();
  });

  it('blocks detail requests when adoption is disabled', () => {
    const { controller, adoptionService } = buildController(false);

    expect(() => controller.findOne('PET-0001')).toThrow(NotFoundException);
    expect(adoptionService.findOne).not.toHaveBeenCalled();
  });

  it('serves list requests when adoption is enabled', async () => {
    const { controller, adoptionService } = buildController(true);

    await expect(controller.findAll('available', '5')).resolves.toEqual([
      { id: 'PET-0001' },
    ]);
    expect(adoptionService.findAll).toHaveBeenCalledWith('available', 5);
  });

  it('serves detail requests when adoption is enabled', async () => {
    const { controller, adoptionService } = buildController(true);

    await expect(controller.findOne('PET-0001')).resolves.toEqual({
      id: 'PET-0001',
    });
    expect(adoptionService.findOne).toHaveBeenCalledWith('PET-0001');
  });
});
