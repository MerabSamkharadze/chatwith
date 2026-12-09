import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import type { Persona } from '@marginalia/contract';
import type { Observable } from 'rxjs';

import { API_BASE } from './api-base';

const PERSONAS_URL = `${API_BASE}/personas`;

@Injectable({ providedIn: 'root' })
export class PersonasApi {
  private readonly http = inject(HttpClient);

  list(): Observable<Persona[]> {
    return this.http.get<Persona[]>(PERSONAS_URL);
  }

  find(personaId: string): Observable<Persona> {
    return this.http.get<Persona>(`${PERSONAS_URL}/${encodeURIComponent(personaId)}`);
  }
}
