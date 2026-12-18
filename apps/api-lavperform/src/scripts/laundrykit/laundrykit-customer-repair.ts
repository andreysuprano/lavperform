import type { LaundryKitClientCatalog } from './laundrykit-client-catalog';
import {
  laundryKitTimestampPrefix,
  type LaundryKitOperation,
} from './laundrykit-operation.mapper';

export interface CsvClient {
  name: string;
  identifier: string;
  phone: string | null;
  visits: number;
}

export interface StoredCustomer {
  id: string;
  name: string;
  cpf: string | null;
  phone: string | null;
}

export interface StoredOrderRef {
  id: string;
  externalOrderId: string | null;
  customerId: string | null;
}

export interface OrderOwner {
  name: string;
  cpf?: string;
  phone?: string;
}

export interface CsvPlan {
  phonesToFill: { customerId: string; name: string; phone: string }[];
  phoneConflicts: { customerId: string; name: string; phone: string }[];
  missingPeople: CsvClient[];
  withoutValidPhone: number;
}

export interface OrderPlan {
  correct: number;
  moveToExisting: { orderId: string; from: string | null; to: string }[];
  moveToNew: { orderId: string; from: string | null; owner: OrderOwner }[];
  notFoundAtPartner: string[];
  withoutIdentity: string[];
}

const digits = (value?: string | null): string => (value ?? '').replace(/\D/g, '');

/** "55 031988256954", "5531 31987124268" → 5531988256954. Só celular brasileiro. */
export function parseCsvPhone(raw?: string | null): string | null {
  const parts = (raw ?? '').trim().split(/\s+/);
  const national = digits(parts[parts.length - 1]).replace(/^0+/, '');
  return /^[1-9]\d9\d{8}$/.test(national) ? `55${national}` : null;
}

/** DDD + 8 últimos dígitos: o WhatsApp grava alguns celulares sem o nono dígito. */
export function phoneKey(phone?: string | null): string | null {
  const value = digits(phone);
  const national = value.startsWith('55') && value.length >= 12 ? value.slice(2) : value;
  if (national.length !== 10 && national.length !== 11) return null;
  return national.slice(0, 2) + national.slice(-8);
}

function parseCsvLine(line: string): string[] {
  const cells: string[] = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < line.length; i++) {
    const char = line[i];
    if (quoted && char === '"' && line[i + 1] === '"') {
      cell += '"';
      i++;
    } else if (char === '"') {
      quoted = !quoted;
    } else if (char === ',' && !quoted) {
      cells.push(cell);
      cell = '';
    } else {
      cell += char;
    }
  }
  return [...cells, cell];
}

export function parseClientsCsv(content: string): CsvClient[] {
  const [header, ...lines] = content
    .replace(/^\uFEFF/, '')
    .split(/\r?\n/)
    .filter((line) => line.trim());
  const columns = parseCsvLine(header ?? '').map((column) => column.trim());
  const column = (name: string): number => {
    const index = columns.indexOf(name);
    if (index < 0) throw new Error(`Coluna "${name}" não encontrada no CSV`);
    return index;
  };
  const name = column('Nome');
  const identifier = column('Identificador');
  const phone = column('Telefone');
  const visits = column('Visitas');

  return lines.map((line) => {
    const cells = parseCsvLine(line);
    return {
      name: cells[name]?.trim() ?? '',
      identifier: digits(cells[identifier]),
      phone: parseCsvPhone(cells[phone]),
      visits: Number(cells[visits]) || 0,
    };
  });
}

function indexCustomers(customers: StoredCustomer[]) {
  const byCpf = new Map<string, StoredCustomer>();
  const byPhone = new Map<string, StoredCustomer>();
  for (const customer of customers) {
    const cpf = digits(customer.cpf);
    if (cpf) byCpf.set(cpf, customer);
    const phone = phoneKey(customer.phone);
    if (phone) byPhone.set(phone, customer);
  }
  return { byCpf, byPhone };
}

export function planFromCsv(clients: CsvClient[], customers: StoredCustomer[]): CsvPlan {
  const { byCpf, byPhone } = indexCustomers(customers);
  const reserved = new Set(byPhone.keys());
  const plan: CsvPlan = {
    phonesToFill: [],
    phoneConflicts: [],
    missingPeople: [],
    withoutValidPhone: 0,
  };

  for (const client of clients) {
    const key = phoneKey(client.phone);
    const customer = byCpf.get(client.identifier);
    if (!customer) {
      if (!key || !byPhone.has(key)) plan.missingPeople.push(client);
      continue;
    }
    if (customer.phone) continue;
    if (!client.phone || !key) {
      plan.withoutValidPhone++;
      continue;
    }
    const entry = { customerId: customer.id, name: customer.name, phone: client.phone };
    if (reserved.has(key)) {
      plan.phoneConflicts.push(entry);
    } else {
      reserved.add(key);
      plan.phonesToFill.push(entry);
    }
  }

  return plan;
}

function ownerKey(owner: OrderOwner): string | null {
  return digits(owner.cpf) || phoneKey(owner.phone);
}

/**
 * Dono de cada venda segundo a Laundry Kit. O pedido gravado usa o OP_ID ou,
 * quando agrupa máquinas, o prefixo T{timestamp}. Prefixo com dois donos é
 * descartado, porque não dá para saber de quem é.
 */
export function indexOrderOwners(
  operations: LaundryKitOperation[],
  catalog: LaundryKitClientCatalog,
): Map<string, OrderOwner> {
  const owners = new Map<string, OrderOwner>();
  const ambiguous = new Set<string>();

  for (const operation of operations) {
    const { name, cpf, phone } = catalog.resolveCustomer(operation);
    const owner: OrderOwner = { name, cpf, phone };
    const opId = operation.OP_ID.trim();
    for (const key of new Set([opId, laundryKitTimestampPrefix(opId) ?? opId])) {
      const known = owners.get(key);
      if (known && ownerKey(known) !== ownerKey(owner)) ambiguous.add(key);
      else owners.set(key, owner);
    }
  }

  for (const key of ambiguous) owners.delete(key);
  return owners;
}

export function planOrders(
  orders: StoredOrderRef[],
  customers: StoredCustomer[],
  owners: Map<string, OrderOwner>,
): OrderPlan {
  const { byCpf, byPhone } = indexCustomers(customers);
  const plan: OrderPlan = {
    correct: 0,
    moveToExisting: [],
    moveToNew: [],
    notFoundAtPartner: [],
    withoutIdentity: [],
  };

  for (const order of orders) {
    const owner = order.externalOrderId ? owners.get(order.externalOrderId) : undefined;
    if (!owner) {
      plan.notFoundAtPartner.push(order.id);
      continue;
    }
    const cpf = digits(owner.cpf);
    const phone = phoneKey(owner.phone);
    if (!cpf && !phone) {
      plan.withoutIdentity.push(order.id);
      continue;
    }
    const target =
      (cpf ? byCpf.get(cpf) : undefined) ?? (phone ? byPhone.get(phone) : undefined);
    if (!target) {
      plan.moveToNew.push({ orderId: order.id, from: order.customerId, owner });
    } else if (target.id === order.customerId) {
      plan.correct++;
    } else {
      plan.moveToExisting.push({ orderId: order.id, from: order.customerId, to: target.id });
    }
  }

  return plan;
}
