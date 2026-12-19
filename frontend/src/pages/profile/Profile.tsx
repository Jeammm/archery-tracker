import { FormEvent, useState } from "react";
import { Mail, ShieldCheck } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { api, apiErrorMessage } from "@/services/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Avatar } from "@/components/layout/UserMenu";
import { toast } from "@/hooks/use-toast";
import { User } from "@/types/auth";

export const Profile = () => {
  const { user, setUser, logout } = useAuth();
  const [name, setName] = useState(user?.name || "");
  const [isSaving, setIsSaving] = useState(false);

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setIsSaving(true);
    try {
      const { data } = await api.patch<User>("/me", { name });
      setUser(data);
      toast({ title: "Profile updated", variant: "success" });
    } catch (error) {
      toast({ title: "Could not save", description: apiErrorMessage(error), variant: "destructive" });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="mx-auto w-full max-w-2xl">
      <p className="eyebrow">Account</p>
      <h1 className="page-title mt-1">Profile</h1>

      <div className="surface mt-8 overflow-hidden">
        <div className="bg-glow flex items-center gap-4 border-b border-border/60 p-6">
          <Avatar className="h-16 w-16 text-xl" />
          <div className="min-w-0">
            <p className="truncate text-lg font-semibold">{user?.name}</p>
            <p className="flex items-center gap-1.5 truncate text-sm text-muted-foreground">
              <Mail size={14} /> {user?.email}
            </p>
          </div>
        </div>

        <form onSubmit={onSubmit} className="space-y-6 p-6">
          <div className="space-y-2">
            <label htmlFor="name" className="text-sm font-medium">Display name</label>
            <Input id="name" value={name} onChange={(e) => setName(e.target.value)} maxLength={80} className="h-11 rounded-xl" />
          </div>
          <div className="space-y-2">
            <label className="text-sm font-medium">Email</label>
            <Input value={user?.email || ""} disabled className="h-11 rounded-xl" />
            <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <ShieldCheck size={13} /> Managed by your Google account
            </p>
          </div>
          <div className="flex justify-between gap-2 pt-2">
            <Button type="button" variant="ghost" onClick={logout} className="text-destructive hover:text-destructive">
              Sign out
            </Button>
            <Button type="submit" disabled={isSaving || !name.trim() || name === user?.name}>
              {isSaving ? "Saving…" : "Save changes"}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
};
