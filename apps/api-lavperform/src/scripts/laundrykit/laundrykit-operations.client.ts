import { postLaundrykitPages, type LaundryKitRouteArgs } from './laundrykit-api.client';
import type {
  LaundryKitOperation,
  LaundryKitOperationsResponse,
} from './laundrykit-operation.mapper';

export async function fetchLaundrykitOperations(
  args: LaundryKitRouteArgs,
  timestampStart: number,
  timestampLast: number,
): Promise<LaundryKitOperation[]> {
  const pages = await postLaundrykitPages<LaundryKitOperationsResponse>(
    args,
    'LKO_OPERATIONS',
    { STORE_ID: args.storeId, TIMESTAMP_START: timestampStart, TIMESTAMP_LAST: timestampLast },
    ['LAST_EVALUATED_KEY_OP_ID', 'LAST_EVALUATED_KEY_TIMESTAMP'],
  );
  return pages.flatMap((page) => page.operations ?? []);
}
