import type { UpdateAgentPersonaInput } from '../agent/ports/agent.repository.port';
import type { DirectContextInstruction } from './direct-context-instruction';

export function mergeDirectPersonaUpdate(
  direct: DirectContextInstruction,
  contextPrompt?: string,
): UpdateAgentPersonaInput {
  const update: UpdateAgentPersonaInput = {};
  if (contextPrompt !== undefined) {
    update.contextPrompt = contextPrompt;
  }
  if (direct.personaPatch?.personaName) {
    update.personaName = direct.personaPatch.personaName;
  }
  if (direct.personaPatch?.welcomeMessage) {
    update.welcomeMessage = direct.personaPatch.welcomeMessage;
  }
  return update;
}

export function directPersonaNeedsUpdate(direct: DirectContextInstruction, writesContext: boolean): boolean {
  if (writesContext) return true;
  return Boolean(direct.personaPatch?.personaName || direct.personaPatch?.welcomeMessage);
}