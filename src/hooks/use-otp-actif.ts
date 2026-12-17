import { useQuery } from "@tanstack/react-query";
import { fetchEtatOtp } from "@/lib/api-client";

/**
 * OTP par SMS actifs ? Sert aux textes et au PIN oublié. Les confirmations se fient à `otpRequis`
 * renvoyé par l'API. Pas encore de réponse, ou API plus ancienne sans cette route : undefined
 * (l'app garde alors le parcours avec code SMS).
 */
export function useOtpActif(): boolean | undefined {
  const { data } = useQuery({
    queryKey: ["otp-etat"],
    queryFn: fetchEtatOtp,
    staleTime: 5 * 60_000,
    retry: 1,
  });
  return data?.otpActif;
}
