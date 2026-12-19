export interface User {
  id: string;
  name: string;
  email: string;
  picture?: string | null;
  token: string;
}

export interface AuthContextType {
  user: User | null;
  setUser: (user: User | null) => void;
  loginWithGoogle: (credential: string) => Promise<boolean>;
  logout: () => void;
  refreshUser: () => Promise<void>;
  doNotShowTutorialModal: boolean;
  onClickDoNotShowTutorialModal: (doNotShow: boolean) => void;
}
