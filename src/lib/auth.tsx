import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import type { Session } from '@supabase/supabase-js';
import i18n from '../i18n';
import { supabase, type Department, type Employee } from './supabase';

type AuthState = {
  loading: boolean;
  session: Session | null;
  employee: Employee | null;
  departments: Department[];
  isManager: boolean;
  isOwner: boolean;
  refresh: () => Promise<void>;
  updateMe: (patch: Partial<Employee>) => Promise<void>;
  signOut: () => Promise<void>;
};

const Ctx = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [loading, setLoading] = useState(true);
  const [session, setSession] = useState<Session | null>(null);
  const [employee, setEmployee] = useState<Employee | null>(null);
  const [departments, setDepartments] = useState<Department[]>([]);

  const load = useCallback(async (s: Session | null) => {
    if (!s) {
      setEmployee(null);
      setDepartments([]);
      setLoading(false);
      return;
    }
    const { data: emp } = await supabase
      .from('employees')
      .select('*, employee_departments(departments(id, name, sort_order))')
      .eq('user_id', s.user.id)
      .eq('is_active', true)
      .maybeSingle();
    if (emp) {
      const { employee_departments, ...rest } = emp as Employee & {
        employee_departments: { departments: Department }[];
      };
      setEmployee(rest);
      setDepartments(employee_departments.map((d) => d.departments).sort((a, b) => a.sort_order - b.sort_order));
      if (rest.language !== i18n.language) i18n.changeLanguage(rest.language);
    } else {
      setEmployee(null);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      load(data.session);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((event, s) => {
      setSession(s);
      if (event === 'SIGNED_IN' || event === 'SIGNED_OUT' || event === 'USER_UPDATED') {
        setLoading(true);
        // außerhalb des Callbacks laden (Empfehlung von Supabase)
        setTimeout(() => load(s), 0);
      }
    });
    return () => sub.subscription.unsubscribe();
  }, [load]);

  const refresh = useCallback(() => load(session), [load, session]);

  const updateMe = useCallback(
    async (patch: Partial<Employee>) => {
      if (!employee) return;
      const { error } = await supabase.from('employees').update(patch).eq('id', employee.id);
      if (error) throw error;
      setEmployee({ ...employee, ...patch });
      if (patch.language) i18n.changeLanguage(patch.language);
    },
    [employee],
  );

  const signOut = useCallback(async () => {
    await supabase.auth.signOut();
  }, []);

  const value: AuthState = {
    loading,
    session,
    employee,
    departments,
    isManager: employee?.role === 'manager' || employee?.role === 'owner',
    isOwner: employee?.role === 'owner',
    refresh,
    updateMe,
    signOut,
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAuth(): AuthState {
  const v = useContext(Ctx);
  if (!v) throw new Error('useAuth outside AuthProvider');
  return v;
}
