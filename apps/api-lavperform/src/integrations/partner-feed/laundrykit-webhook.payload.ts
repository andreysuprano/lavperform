import {
  LaundryKitClientCatalog,
  type LaundryKitClientDetails,
  type LaundryKitClientUser,
  type LaundryKitEnrichedCustomer,
} from '../../scripts/laundrykit/laundrykit-client-catalog';
import type { LaundryKitOperation } from '../../scripts/laundrykit/laundrykit-operation.mapper';

const LIST_KEYS = ['opList', 'OP_LIST', 'operations', 'OPERATIONS', 'op_list'] as const;
const CLIENT_KEYS = ['userClient', 'userclient', 'USER_CLIENT', 'UserClient'] as const;

function parseJson(value: unknown): unknown {
  if (typeof value !== 'string') return value;
  const trimmed = value.trim();
  if (!trimmed.startsWith('{') && !trimmed.startsWith('[')) return value;
  try {
    return JSON.parse(trimmed) as unknown;
  } catch {
    return value;
  }
}

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

function asOperations(value: unknown): LaundryKitOperation[] | null {
  if (!Array.isArray(value)) return null;
  const operations = value.filter(
    (item): item is LaundryKitOperation =>
      !!item &&
      typeof item === 'object' &&
      typeof (item as { OP_ID?: unknown }).OP_ID === 'string' &&
      (item as { OP_ID: string }).OP_ID.trim().length > 0,
  );
  return operations.length > 0 ? operations : null;
}

function collectNodes(input: unknown): unknown[] {
  const nodes: unknown[] = [];
  const visit = (value: unknown, depth: number) => {
    const parsed = parseJson(value);
    nodes.push(parsed);
    if (depth >= 3) return;
    if (Array.isArray(parsed)) {
      for (const item of parsed) visit(item, depth + 1);
      return;
    }
    const record = asRecord(parsed);
    if (!record) return;
    for (const key of ['body', 'data', 'DATA', 'json'] as const) {
      if (key in record) visit(record[key], depth + 1);
    }
  };
  visit(input, 0);
  return nodes;
}

/**
 * A Laundry Kit envia a venda em `body.opList`. Também aceita `operations`,
 * o JSON desse corpo em string e uma operação solta.
 */
export function extractLaundryKitWebhookOperations(input: unknown): LaundryKitOperation[] {
  for (const node of collectNodes(input)) {
    const fromList = asOperations(node);
    if (fromList) return fromList;

    const record = asRecord(node);
    if (!record) continue;

    for (const key of LIST_KEYS) {
      const operations = asOperations(record[key]);
      if (operations) return operations;
    }

    if (typeof record.OP_ID === 'string' && record.OP_ID.trim()) {
      return [record as unknown as LaundryKitOperation];
    }
  }

  return [];
}

function clientDetails(record: Record<string, unknown>): LaundryKitClientDetails | undefined {
  const direct = asRecord(record.Details) ?? asRecord(record.details);
  if (direct) return direct as LaundryKitClientDetails;
  const user = asRecord(record.USER) ?? asRecord(record.user);
  const nested = user ? asRecord(user.Details) ?? asRecord(user.details) : null;
  return nested ? (nested as LaundryKitClientDetails) : undefined;
}

/**
 * O webhook manda o cliente em `userClient`, ao lado de `opList`.
 * `Details.Identifier` é o CPF. O telefone é `Cellphone` + `CellphoneCode`.
 */
export function customerFromLaundryKitWebhook(
  input: unknown,
  operation: LaundryKitOperation,
): LaundryKitEnrichedCustomer | null {
  for (const node of collectNodes(input)) {
    const record = asRecord(node);
    if (!record) continue;

    for (const key of CLIENT_KEYS) {
      const client = asRecord(record[key]);
      if (!client) continue;
      const details = clientDetails(client);
      if (!details) continue;

      const userId =
        (typeof client.USER_ID === 'string' && client.USER_ID.trim()) ||
        operation.USER_ID;
      const user: LaundryKitClientUser = {
        USER_ID: userId,
        Details: details,
      };
      const catalog = LaundryKitClientCatalog.fromClients([
        {
          ID: details.Identifier?.trim() || userId || 'webhook-client',
          USER_ID: userId,
          USER: user,
        },
      ]);

      return catalog.resolveCustomer({
        ...operation,
        USER_ID: operation.USER_ID ?? userId,
        USER_IDENTIFIER: operation.USER_IDENTIFIER ?? details.Identifier,
      });
    }
  }

  return null;
}
