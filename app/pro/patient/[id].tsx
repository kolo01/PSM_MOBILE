import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useLocalSearchParams, useRouter } from "expo-router";
import { ShieldCheck, UserRound } from "lucide-react-native";
import { StyleSheet, View } from "react-native";
import { Button, Text } from "react-native-paper";
import { Chargement, Puces } from "@/components/pro/commun";
import { Badge } from "@/components/ui/badge";
import { Carte, EcranTitre, Ligne, TitreSection, Vide, fmtDate } from "@/components/ui/kit";
import { Screen } from "@/components/ui/screen";
import { ApiError } from "@/lib/api-client";
import { ANTECEDENT_LABELS, cliniqueApi, GRAVITE_LABELS } from "@/lib/api/carnet";
import { consultationsApi, examsApi, ordonnancesApi, vaccinationsApi } from "@/lib/api/dossier";
import { fetchPatientById } from "@/lib/api/patients";
import { colors, spacing } from "@/theme";

const RUBRIQUES = ["Résumé", "Consultations", "Ordonnances", "Examens", "Vaccins", "Antécédents"] as const;
type Rubrique = (typeof RUBRIQUES)[number];

const age = (naissance: string) => {
  const n = new Date(naissance);
  const a = new Date();
  let ans = a.getFullYear() - n.getFullYear();
  if (a < new Date(a.getFullYear(), n.getMonth(), n.getDate())) ans--;
  return ans;
};

/**
 * Dossier d'un patient en lecture (accès vérifié par l'API à chaque requête). Clés « pro-… » : rien
 * n'est gardé sur le téléphone. La saisie de consultation reste sur le web.
 */
export default function DossierPatientPro() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const [rubrique, setRubrique] = useState<Rubrique>("Résumé");
  const patient = useQuery({ queryKey: ["pro-patient", id], queryFn: () => fetchPatientById(id), retry: false, enabled: !!id });
  const ok = !!patient.data;
  const consultations = useQuery({ queryKey: ["pro-consultations", id], queryFn: () => consultationsApi.list(id), enabled: ok && (rubrique === "Consultations" || rubrique === "Résumé") });
  const ordonnances = useQuery({ queryKey: ["pro-ordonnances", id], queryFn: () => ordonnancesApi.list(id), enabled: ok && rubrique === "Ordonnances" });
  const examens = useQuery({ queryKey: ["pro-examens", id], queryFn: () => examsApi.list(id), enabled: ok && rubrique === "Examens" });
  const vaccins = useQuery({ queryKey: ["pro-vaccins", id], queryFn: () => vaccinationsApi.list(id), enabled: ok && rubrique === "Vaccins" });
  const clinique = useQuery({ queryKey: ["pro-clinique", id], queryFn: () => cliniqueApi.all(id), enabled: ok && (rubrique === "Antécédents" || rubrique === "Résumé") });

  if (patient.error instanceof ApiError && (patient.error.status === 403 || patient.error.status === 404)) {
    return (
      <Screen>
        <EcranTitre icon={ShieldCheck} titre="Accès refusé" />
        <Carte>
          <Text style={{ fontWeight: "700" }}>Vous n&apos;avez pas accès à ce dossier</Text>
          <Text style={s.petit}>
            L&apos;accès suppose un consentement du patient, d&apos;être son médecin traitant, un rendez-vous, une orientation, ou un accès
            d&apos;urgence justifié.
          </Text>
        </Carte>
      </Screen>
    );
  }
  if (!patient.data) {
    return (
      <Screen>
        <Chargement texte="Ouverture du dossier…" />
      </Screen>
    );
  }
  const p = patient.data;
  const allergiesCliniques = clinique.data?.allergies ?? [];

  return (
    <Screen refreshing={patient.isRefetching} onRefresh={() => patient.refetch()}>
      <EcranTitre icon={UserRound} titre={`${p.prenom} ${p.nom}`} sousTitre={`${p.psmId} · ${p.sexe === "F" ? "Femme" : "Homme"} · ${age(p.dateNaissance)} ans`} />
      <View style={s.actions}>
        <Button mode="outlined" compact onPress={() => router.push({ pathname: "/pro/messages", params: { patientId: p.id } })}>
          Écrire au patient
        </Button>
      </View>
      <Puces options={RUBRIQUES} valeur={rubrique} onChange={setRubrique} />

      {rubrique === "Résumé" && (
        <>
          <Carte alerte={p.allergies.filter(Boolean).length > 0 || allergiesCliniques.length > 0}>
            <TitreSection>Allergies</TitreSection>
            {p.allergies.filter(Boolean).length === 0 && allergiesCliniques.length === 0 ? (
              <Vide>Aucune allergie connue.</Vide>
            ) : (
              <View style={s.badges}>
                {p.allergies.filter(Boolean).map((a) => (
                  <Badge key={a} label={a} variant="destructive" />
                ))}
                {allergiesCliniques.map((a) => (
                  <Badge key={a.id} label={`${a.substance} (${GRAVITE_LABELS[a.gravite]})`} variant="destructive" />
                ))}
              </View>
            )}
          </Carte>
          <Carte>
            <Ligne titre="Né(e) le" detail={fmtDate(p.dateNaissance)} />
            <Ligne titre="Groupe sanguin" detail={p.groupeSanguin || "Non renseigné"} />
            <Ligne titre="Pathologies chroniques" detail={p.pathologiesChroniques.filter(Boolean).join(", ") || "Aucune"} />
            <Ligne titre="Médecin traitant" detail={p.medecinTraitantNom || "Non désigné"} />
            {p.personneConfiance?.nom ? (
              <Ligne titre="Personne de confiance" detail={[p.personneConfiance.nom, p.personneConfiance.lien, p.personneConfiance.telephone].filter(Boolean).join(" · ")} />
            ) : null}
          </Carte>
          <TitreSection>Dernière consultation</TitreSection>
          {consultations.isLoading && <Chargement />}
          {consultations.data?.[0] ? <CarteConsultation c={consultations.data[0]} /> : !consultations.isLoading && <Vide>Aucune consultation.</Vide>}
        </>
      )}

      {rubrique === "Consultations" && (
        <>
          {consultations.isLoading && <Chargement />}
          {consultations.data?.length === 0 && <Vide>Aucune consultation.</Vide>}
          {consultations.data?.map((c) => (
            <CarteConsultation key={c.id} c={c} />
          ))}
        </>
      )}

      {rubrique === "Ordonnances" && (
        <>
          {ordonnances.isLoading && <Chargement />}
          {ordonnances.data?.length === 0 && <Vide>Aucune ordonnance.</Vide>}
          {ordonnances.data?.map((o) => (
            <Carte key={o.id}>
              <Text style={{ fontWeight: "700" }}>
                {fmtDate(o.date)} · {o.prescripteur}
              </Text>
              {o.medicaments.map((m, i) => (
                <Ligne key={i} titre={m.nom} detail={[m.posologie, m.duree].filter(Boolean).join(" · ")} />
              ))}
              {o.delivreeLe ? <Badge label={`Délivrée le ${fmtDate(o.delivreeLe)}`} variant="success" /> : null}
            </Carte>
          ))}
        </>
      )}

      {rubrique === "Examens" && (
        <>
          {examens.isLoading && <Chargement />}
          {examens.data && examens.data.bio.length + examens.data.imagerie.length + examens.data.fonctionnels.length + examens.data.autres.length === 0 && (
            <Vide>Aucun examen.</Vide>
          )}
          {examens.data?.bio.map((e) => (
            <Carte key={e.id}>
              <Text style={{ fontWeight: "700" }}>
                Biologie · {fmtDate(e.date)} · {e.labo}
              </Text>
              {e.items.map((it, i) => (
                <Text key={i} style={[s.petit, it.alerte && { color: colors.destructive, fontWeight: "700" }]}>
                  {it.nom} : {it.valeur} (norme {it.norme})
                </Text>
              ))}
            </Carte>
          ))}
          {examens.data?.imagerie.map((e) => (
            <Carte key={e.id}>
              <Ligne titre={`Imagerie · ${e.type} · ${fmtDate(e.date)}`} detail={e.conclusion} />
            </Carte>
          ))}
          {examens.data?.fonctionnels.map((e) => (
            <Carte key={e.id}>
              <Ligne titre={`${e.type} · ${fmtDate(e.date)}`} detail={e.conclusion} />
            </Carte>
          ))}
          {examens.data?.autres.map((e) => (
            <Carte key={e.id}>
              <Ligne titre={`${e.titre} · ${fmtDate(e.date)}`} detail={e.description} />
            </Carte>
          ))}
        </>
      )}

      {rubrique === "Vaccins" && (
        <>
          {vaccins.isLoading && <Chargement />}
          {vaccins.data?.length === 0 && <Vide>Aucune vaccination enregistrée.</Vide>}
          {vaccins.data?.map((v) => (
            <Carte key={v.id}>
              <Ligne titre={`${v.nom} · ${fmtDate(v.date)}`} detail={[v.professionnel, v.etablissement, v.rappel ? `rappel : ${fmtDate(v.rappel)}` : null].filter(Boolean).join(" · ")} />
              {v.autoDeclare && !v.validatedBy ? <Badge label="Déclaré par le patient" variant="warning" /> : null}
            </Carte>
          ))}
        </>
      )}

      {rubrique === "Antécédents" && (
        <>
          {clinique.isLoading && <Chargement />}
          {clinique.data && (
            <>
              <TitreSection>Antécédents</TitreSection>
              {clinique.data.antecedents.length === 0 && <Vide>Aucun antécédent.</Vide>}
              {clinique.data.antecedents.map((a) => (
                <Carte key={a.id}>
                  <Ligne titre={a.libelle} detail={[ANTECEDENT_LABELS[a.type], a.date ? fmtDate(a.date) : null, a.notes].filter(Boolean).join(" · ")} />
                </Carte>
              ))}
              <TitreSection>Pathologies</TitreSection>
              {clinique.data.pathologies.length === 0 && <Vide>Aucune pathologie déclarée.</Vide>}
              {clinique.data.pathologies.map((a) => (
                <Carte key={a.id}>
                  <Ligne titre={a.libelle} detail={[a.statut === "active" ? "Active" : "Résolue", a.dateDiagnostic ? fmtDate(a.dateDiagnostic) : null].filter(Boolean).join(" · ")} />
                </Carte>
              ))}
              <TitreSection>Hospitalisations</TitreSection>
              {clinique.data.hospitalisations.length === 0 && <Vide>Aucune hospitalisation.</Vide>}
              {clinique.data.hospitalisations.map((h) => (
                <Carte key={h.id}>
                  <Ligne titre={`${h.etablissement} · ${fmtDate(h.dateEntree)}`} detail={h.motif} />
                </Carte>
              ))}
            </>
          )}
        </>
      )}

      <Text style={s.petit}>La saisie de consultation, d&apos;ordonnance et de constantes se fait depuis l&apos;espace pro sur le web.</Text>
    </Screen>
  );
}

function CarteConsultation({ c }: { c: { id: string; date: string; professionnel: string; specialite: string; motif: string; diagnostic: string; conduite: string } }) {
  return (
    <Carte>
      <Text style={{ fontWeight: "700" }}>
        {fmtDate(c.date)} · {c.professionnel}
      </Text>
      <Text style={s.petit}>{c.specialite}</Text>
      <Ligne titre="Motif" detail={c.motif} />
      <Ligne titre="Diagnostic" detail={c.diagnostic} />
      {c.conduite ? <Ligne titre="Conduite à tenir" detail={c.conduite} /> : null}
    </Carte>
  );
}

const s = StyleSheet.create({
  petit: { fontSize: 12, color: colors.mutedForeground },
  badges: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  actions: { flexDirection: "row", gap: spacing.sm },
});
