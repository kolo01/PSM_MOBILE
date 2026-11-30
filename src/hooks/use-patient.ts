import { useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { fetchMyPatientProfile, fetchPatientById } from "@/lib/api/patients";
import { setActivePatientId, useActivePatientId } from "@/lib/active-patient";

/** Profil du titulaire du compte (toujours le sien). */
export function useSelfPatient() {
  return useQuery({
    queryKey: ["patients", "me"],
    queryFn: fetchMyPatientProfile,
    staleTime: 60_000,
  });
}

/** Carnet affiché : le sien ou celui du proche choisi (écran « Mes proches »). */
export function usePatient() {
  const activeId = useActivePatientId();
  const self = useSelfPatient();
  const surProche = !!activeId && !!self.data && activeId !== self.data.id;
  const proche = useQuery({
    queryKey: ["patients", "proche", activeId],
    queryFn: () => fetchPatientById(activeId as string),
    enabled: surProche,
    staleTime: 60_000,
    retry: false,
  });

  useEffect(() => {
    if (surProche && proche.isError) setActivePatientId(null);
  }, [surProche, proche.isError]);

  return surProche && !proche.isError ? proche : self;
}
