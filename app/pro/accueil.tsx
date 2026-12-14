import { useQuery } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import { Bell, Building2, ChevronRight } from "lucide-react-native";
import { StyleSheet, View } from "react-native";
import { Text } from "react-native-paper";
import { Chargement, PastilleStatut, Rangee, Stat, useProfilPro } from "@/components/pro/commun";
import { Carte, TitreSection, Vide } from "@/components/ui/kit";
import { PressableScale } from "@/components/ui/pressable-scale";
import { Screen } from "@/components/ui/screen";
import { notificationsApi } from "@/lib/api/carnet";
import { alertesApi, heureDe, jourIso, proEtablissementsApi, proPatientsApi, proRdvApi } from "@/lib/api/pro";
import { colors, radius, spacing } from "@/theme";

export default function AccueilPro() {
  const router = useRouter();
  const profil = useProfilPro();
  const aujourdhui = jourIso(new Date());
  const rdv = useQuery({ queryKey: ["pro-rdv", aujourdhui], queryFn: () => proRdvApi.list(aujourdhui) });
  const patients = useQuery({ queryKey: ["pro-mes-patients"], queryFn: proPatientsApi.mesPatients });
  const alertes = useQuery({ queryKey: ["pro-alertes", false], queryFn: () => alertesApi.list(false) });
  const etabs = useQuery({ queryKey: ["pro-etablissements"], queryFn: proEtablissementsApi.lister });
  const notifs = useQuery({ queryKey: ["pro-notifications"], queryFn: notificationsApi.list, refetchInterval: 60_000 });

  const demandes = (etabs.data ?? []).filter((r) => r.statut === "en_attente");
  const duJour = (rdv.data ?? []).filter((r) => r.statut !== "Annulé").sort((a, b) => a.date.localeCompare(b.date));
  const rafraichir = () => Promise.all([profil.refetch(), rdv.refetch(), patients.refetch(), alertes.refetch(), etabs.refetch(), notifs.refetch()]);

  if (profil.isLoading) {
    return (
      <Screen>
        <Chargement texte="Chargement de votre espace…" />
      </Screen>
    );
  }
  const pro = profil.data;

  return (
    <Screen refreshing={rdv.isRefetching} onRefresh={rafraichir}>
      <View style={s.entete}>
        <View style={{ flex: 1 }}>
          <Text style={s.surtitre}>ESPACE PSM PRO</Text>
          <Text style={s.bonjour}>Bonjour {pro?.nom ?? ""}</Text>
          <Text style={s.detail}>
            {pro?.specialite} · {pro?.numeroOrdre}
          </Text>
        </View>
        <PressableScale onPress={() => router.push("/pro/notifications")} style={s.cloche} accessibilityLabel="Notifications">
          <Bell size={20} color={colors.primaryForeground} />
          {(notifs.data?.nonLues ?? 0) > 0 && (
            <View style={s.badge}>
              <Text style={s.badgeTexte}>{notifs.data!.nonLues}</Text>
            </View>
          )}
        </PressableScale>
      </View>

      {pro?.statut && pro.statut !== "actif" && (
        <Carte alerte>
          <Text style={{ fontWeight: "700" }}>Compte {pro.statut === "validation" ? "en cours de validation" : "suspendu"}</Text>
          <Text style={s.petit}>Certaines actions restent indisponibles tant que votre compte n&apos;est pas actif.</Text>
        </Carte>
      )}

      {demandes.length > 0 && (
        <PressableScale onPress={() => router.push("/pro/etablissements")}>
          <Carte>
            <View style={s.ligne}>
              <Building2 size={20} color={colors.primary} />
              <View style={{ flex: 1 }}>
                <Text style={{ fontWeight: "700" }}>
                  {demandes.length} demande{demandes.length > 1 ? "s" : ""} de rattachement
                </Text>
                <Text style={s.petit}>{demandes.map((d) => d.etablissement.nom).join(", ")}</Text>
              </View>
              <ChevronRight size={18} color={colors.mutedForeground} />
            </View>
          </Carte>
        </PressableScale>
      )}

      <Rangee>
        <Stat label="RDV aujourd'hui" valeur={rdv.isLoading ? "…" : duJour.length} onPress={() => router.push("/pro/rdv")} />
        <Stat label="Patients" valeur={patients.isLoading ? "…" : (patients.data?.length ?? 0)} onPress={() => router.push("/pro/patients")} />
        <Stat
          label="Alertes"
          valeur={alertes.isLoading ? "…" : (alertes.data?.length ?? 0)}
          alerte={(alertes.data?.length ?? 0) > 0}
          onPress={() => router.push("/pro/alertes")}
        />
      </Rangee>

      <TitreSection>Rendez-vous du jour</TitreSection>
      {rdv.isLoading && <Chargement />}
      {!rdv.isLoading && duJour.length === 0 && <Vide>Aucun rendez-vous aujourd&apos;hui.</Vide>}
      {duJour.slice(0, 6).map((r) => (
        <PressableScale key={r.id} onPress={() => router.push("/pro/rdv")}>
          <Carte>
            <View style={s.ligne}>
              <Text style={s.heure}>{heureDe(r.date)}</Text>
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={{ fontWeight: "600" }}>{r.patientNom}</Text>
                <Text style={s.petit} numberOfLines={1}>
                  {r.motif || r.type} · {r.lieu ?? "Exercice libéral"}
                </Text>
              </View>
              <PastilleStatut statut={r.statut} />
            </View>
          </Carte>
        </PressableScale>
      ))}

      {(alertes.data?.length ?? 0) > 0 && (
        <>
          <TitreSection>Alertes récentes</TitreSection>
          {alertes.data!.slice(0, 3).map((a) => (
            <PressableScale key={a.id} onPress={() => router.push({ pathname: "/pro/patient/[id]", params: { id: a.patientId } })}>
              <Carte alerte={a.niveau === "critique"}>
                <Text style={{ fontWeight: "600" }}>
                  {a.patientNom} — {a.parametre}
                </Text>
                <Text style={s.petit}>
                  {a.valeur} · seuil : {a.seuil}
                </Text>
              </Carte>
            </PressableScale>
          ))}
        </>
      )}
    </Screen>
  );
}

const s = StyleSheet.create({
  entete: { backgroundColor: colors.primary, borderRadius: radius.xl, padding: spacing.xl, flexDirection: "row", alignItems: "flex-start", gap: spacing.md },
  surtitre: { color: "#FFD6D8", fontSize: 11, fontWeight: "700", letterSpacing: 1 },
  bonjour: { color: colors.primaryForeground, fontSize: 22, fontWeight: "800", marginTop: 4 },
  detail: { color: "#FFE5E6", fontSize: 13, marginTop: 2 },
  cloche: { padding: spacing.sm, borderRadius: 999, backgroundColor: "rgba(255,255,255,0.15)" },
  badge: { position: "absolute", top: -2, right: -2, minWidth: 18, height: 18, borderRadius: 9, backgroundColor: colors.secondary, alignItems: "center", justifyContent: "center", paddingHorizontal: 4 },
  badgeTexte: { color: colors.secondaryForeground, fontSize: 10, fontWeight: "700" },
  ligne: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  heure: { fontSize: 18, fontWeight: "800", minWidth: 54, color: colors.foreground },
  petit: { fontSize: 12, color: colors.mutedForeground },
});
