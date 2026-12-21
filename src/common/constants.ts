export enum AuthAction {
  GetJWKS = 'iam.auth.getJWKS',
  Authenticate = 'iam.auth.authenticate',
  CreateToken = 'iam.auth.createToken',
  RefreshToken = 'iam.auth.refreshToken',
  RevokeToken = 'iam.auth.revokeToken',
  ChangePassword = 'iam.auth.changePassword',
  StartExternalSignIn = 'iam.auth.startExternalSignIn',
  CompleteExternalSignIn = 'iam.auth.completeExternalSignIn',
}

export enum UserAction {
  GetUsers = 'iam.user.getUsers',
  GetUser = 'iam.user.getUser',
  CreateUser = 'iam.user.createUser',
  UpdateUser = 'iam.user.updateUser',
  DeleteUser = 'iam.user.deleteUser',
  SetTemporaryPassword = 'iam.user.setTemporaryPassword',
}

export enum RoleAction {
  GetRoles = 'iam.role.getRoles',
  GetRole = 'iam.role.getRole',
  CreateRole = 'iam.role.createRole',
  UpdateRole = 'iam.role.updateRole',
  DeleteRole = 'iam.role.deleteRole',
  DeleteRoles = 'iam.role.deleteRoles',
}

export const JWT_KEY_ALGORITHM = 'ES256';

export const SERVICE_NAME = 'iam';
