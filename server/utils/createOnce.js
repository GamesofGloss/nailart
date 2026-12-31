/**
 * Creates a product, or updates it if its customId is already saved.
 * That happens when a save worked but its answer got lost, so the admin pressed Save again.
 */
export async function createOnce(Model, fields) {
  try {
    return await Model.create(fields);
  } catch (error) {
    if (error.code !== 11000 || !error.keyPattern?.customId) throw error;
    return Model.findOneAndUpdate({ customId: fields.customId }, fields, {
      returnDocument: "after",
      runValidators: true
    });
  }
}
