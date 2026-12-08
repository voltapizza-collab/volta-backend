import { Prisma } from '@prisma/client';

const models = new Map(Prisma.dmmf.datamodel.models.map((model) => [model.name, model]));
const storeScalars = Object.fromEntries(models.get('Store').fields
  .filter((field) => field.kind !== 'object' && field.name !== 'attendanceZone')
  .map((field) => [field.name, true]));
const returningRecords = new Set([
  'findUnique', 'findUniqueOrThrow', 'findFirst', 'findFirstOrThrow', 'findMany',
  'create', 'update', 'upsert', 'delete',
]);

// Attendance is deployed separately. Ordinary store reads must keep working before
// its migration. Only attendance code explicitly selects the new attendanceZone.
export function selectStoreFields(modelName, args = {}) {
  const model = models.get(modelName);
  if (!model) return args;
  let result = args;
  if (modelName === 'Store' && !args.select) {
    const { include, ...rest } = args;
    result = { ...rest, select: { ...storeScalars, ...include } };
  }
  const mode = result.select ? 'select' : result.include ? 'include' : null;
  if (!mode) return result;
  for (const field of model.fields) {
    if (field.kind !== 'object') continue;
    const selection = result[mode][field.name];
    if (!selection) continue;
    const nested = selectStoreFields(field.type, selection === true ? {} : selection);
    if (selection === true && !Object.keys(nested).length) continue;
    if (nested !== selection) {
      result = { ...result, [mode]: { ...result[mode], [field.name]: nested } };
    }
  }
  return result;
}

export function storeSelection(params, next) {
  if (!returningRecords.has(params.action)) return next(params);
  return next({ ...params, args: selectStoreFields(params.model, params.args) });
}
