import { useLocation } from 'react-router-dom';

// Wohin „Zurück“ führt: zu den Suchergebnissen, wenn man von dort kommt, sonst zur Übersicht des Bereichs
export function useBack(fallback: string): string {
  const { state } = useLocation();
  return (state as { back?: string } | null)?.back ?? fallback;
}
