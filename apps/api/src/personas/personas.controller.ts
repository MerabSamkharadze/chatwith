import { Controller, Get, NotFoundException, Param } from '@nestjs/common';
import type { Persona } from '@marginalia/contract';
import { describePersona, PersonaLibrary } from '@marginalia/engine';

@Controller('personas')
export class PersonasController {
  constructor(private readonly library: PersonaLibrary) {}

  @Get()
  async list(): Promise<Persona[]> {
    return (await this.library.list()).map(describePersona);
  }

  @Get(':personaId')
  async get(@Param('personaId') personaId: string): Promise<Persona> {
    const persona = await this.library.find(personaId);
    if (!persona) throw new NotFoundException(`Unknown persona: ${personaId}`);
    return describePersona(persona);
  }
}
