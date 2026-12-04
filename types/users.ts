export type UserIdentificationType = "RUT" | "Pasaporte" | "DNI";
export type UserRole = "Lector" | "Editor" | "Administrador";
export type UserStatus = "Activo" | "Inactivo";

export interface ModulePermission {
  ver?: boolean;
  crear?: boolean;
  editar?: boolean;
  eliminar?: boolean;
  /** Documentación técnica: firmar como Elaborador, Revisor o Aprobador. */
  elaborar?: boolean;
  revisar?: boolean;
  aprobar?: boolean;
}

export type DocSigningFlags = Required<Pick<ModulePermission, "elaborar" | "revisar" | "aprobar">>;

/** Permisos de firma de documentos técnicos guardados en el miembro. */
export function docSigningFlags(permissions?: UserPermissions): DocSigningFlags {
  const doc = permissions?.documentacionTecnica;
  return { elaborar: Boolean(doc?.elaborar), revisar: Boolean(doc?.revisar), aprobar: Boolean(doc?.aprobar) };
}

export interface UserPermissions {
  usuarios?: ModulePermission;
  estructuraOrganizacional?: ModulePermission;
  matrizIper?: ModulePermission;
  planificacion?: ModulePermission;
  documentacionTecnica?: ModulePermission;
  artp?: ModulePermission;
}

export interface PlatformUser {
  id: string;
  firstName: string;
  lastName: string;
  identificationType: UserIdentificationType;
  identificationNumber: string;
  email: string;
  phone?: string;
  role: UserRole;
  permissions?: UserPermissions;
  status: UserStatus;
  cargoId?: string;
  cargoName?: string;
  areaId?: string;
  areaName?: string;
  organizationId?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface UsersStorageData {
  users: PlatformUser[];
  lastUpdated?: string;
}

export interface UserXlsxRow {
  firstName: string;
  lastName: string;
  identificationType: UserIdentificationType;
  identificationNumber: string;
  email: string;
  phone?: string;
  role: UserRole;
  status?: UserStatus;
}

export interface UserImportXlsxError {
  rowNumber: number;
  item: string;
  errors: string[];
}

export interface UserImportReport {
  totalRecords: number;
  validRecords: number;
  errorRecords: number;
  isValid: boolean;
  errors: UserImportXlsxError[];
  parsedData: UserXlsxRow[];
  summary: {
    newUsersCount: number;
    duplicateEmails: number;
  };
}
