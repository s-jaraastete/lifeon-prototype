export type UserIdentificationType = "RUT" | "Pasaporte" | "DNI";
export type UserRole = "Lector" | "Editor" | "Administrador";
export type UserStatus = "Activo" | "Inactivo";

export interface ModulePermission {
  ver?: boolean;
  crear?: boolean;
  editar?: boolean;
  eliminar?: boolean;
  /** Documentación técnica y Matriz IPER: actuar como Elaborador, Revisor o Aprobador. */
  elaborar?: boolean;
  revisar?: boolean;
  aprobar?: boolean;
}

export type DocSigningFlags = Required<Pick<ModulePermission, "elaborar" | "revisar" | "aprobar">>;

export type WorkflowModule = "documentacionTecnica" | "matrizIper";

/** Roles Elaborador / Revisor / Aprobador guardados en el miembro para un módulo con flujo de aprobación. */
export function docSigningFlags(permissions?: UserPermissions, module: WorkflowModule = "documentacionTecnica"): DocSigningFlags {
  const doc = permissions?.[module];
  return { elaborar: Boolean(doc?.elaborar), revisar: Boolean(doc?.revisar), aprobar: Boolean(doc?.aprobar) };
}

/** True si cambió algún rol de flujo (firma de documentos o Matriz IPER). */
export function workflowRolesChanged(before: UserPermissions, after: UserPermissions): boolean {
  return (["documentacionTecnica", "matrizIper"] as const).some((module) => {
    const a = docSigningFlags(before, module);
    const b = docSigningFlags(after, module);
    return a.elaborar !== b.elaborar || a.revisar !== b.revisar || a.aprobar !== b.aprobar;
  });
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
