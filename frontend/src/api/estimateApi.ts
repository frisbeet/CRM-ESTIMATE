export { API_URL } from "../shared/api/baseApi"
import { projectApi } from "../entities/project/api/projectApi"
import { estimateSectionsAndItemsApi } from "../entities/estimate/api/estimateApi"
import { contractorApi } from "../entities/contractor/api/contractorApi"
import { catalogApi } from "../features/catalog-picker/api/catalogApi"

export const estimateApi = {
  ...projectApi,
  ...estimateSectionsAndItemsApi,
  ...contractorApi,
  ...catalogApi
}


