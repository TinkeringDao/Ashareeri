/-
  Formal Verification of Ashareeri Public-Record Verifier Quorum & 24h Cooling-Off Promotion
  (`scripts/triage_public_report.py`: `evaluate_verifier_quorum_comments` and
   `evaluate_cooling_off_promotion`).

  Standalone Lean 4 (zero external dependencies, kernel-checked proofs only).
-/

namespace AshareeriQuorumProofs

inductive VerifierStatus where
  | active
  | suspended
  deriving DecidableEq, Repr

structure Verifier where
  id : String
  githubUserId : Nat
  district : String
  cohort : String
  status : VerifierStatus
  deriving DecidableEq, Repr

inductive VoteCommand where
  | verify
  | dispute (reason : String)
  deriving DecidableEq, Repr

structure QuorumComment where
  userId : Nat
  cmd : VoteCommand
  deriving DecidableEq, Repr

structure VerifierManifest where
  quorum : Nat := 2
  requireCrossCohort : Bool := true
  coolingOffHours : Nat := 24
  verifiers : List Verifier := []
  deriving Repr

inductive QuorumStatus where
  | pendingQuorum
  | approvedCoolingOff
  | disputedEscalateStewards
  deriving DecidableEq, Repr

inductive PromotionDecision where
  | pendingQuorum
  | enterCoolingOff
  | awaitingCoolingOffWindow
  | disputedEscalateStewards
  | promoteReadyForMerge
  deriving DecidableEq, Repr

def effectiveMinQuorum (manifestQuorum requiredQuorum : Nat) : Nat :=
  max 2 (max manifestQuorum requiredQuorum)

def lookupActiveVerifier (verifiers : List Verifier) (uid : Nat) : Option Verifier :=
  match verifiers with
  | [] => none
  | v :: rest =>
    if v.status != .suspended && v.githubUserId == uid then
      some v
    else
      lookupActiveVerifier rest uid

structure VoteTally where
  approvals : List (Nat × Verifier) := []
  disputes : List (Nat × String) := []
  deriving Repr

def upsertApproval (approvals : List (Nat × Verifier)) (uid : Nat) (v : Verifier) :
    List (Nat × Verifier) :=
  (uid, v) :: approvals.filter (fun pair => pair.1 != uid)

def removeApproval (approvals : List (Nat × Verifier)) (uid : Nat) :
    List (Nat × Verifier) :=
  approvals.filter (fun pair => pair.1 != uid)

def processComment
    (roster : List Verifier)
    (submitterUserId : Nat)
    (tally : VoteTally)
    (c : QuorumComment) : VoteTally :=
  match lookupActiveVerifier roster c.userId with
  | none => tally
  | some v =>
    match c.cmd with
    | .dispute reason =>
      { approvals := removeApproval tally.approvals c.userId
        disputes := (c.userId, reason) :: tally.disputes }
    | .verify =>
      if c.userId == submitterUserId then
        tally
      else
        { tally with approvals := upsertApproval tally.approvals c.userId v }

def distinctCohorts (approved : List Verifier) : List String :=
  approved.foldl
    (fun acc v =>
      if v.cohort != "" && !(acc.contains v.cohort) then
        v.cohort :: acc
      else
        acc)
    []

def hasOutOfDistrict (targetDistrict : String) (approved : List Verifier) : Bool :=
  targetDistrict == "" ||
    approved.any (fun v => v.district != "" && v.district != targetDistrict)

/-- Exact functional mirror of `evaluate_verifier_quorum_comments` status classification. -/
def evaluateQuorumFromTally
    (manifest : VerifierManifest)
    (targetDistrict : String)
    (requiredQuorum : Nat)
    (tally : VoteTally) : QuorumStatus :=
  if !tally.disputes.isEmpty then
    .disputedEscalateStewards
  else
    let approved := tally.approvals.map Prod.snd
    let minQ := effectiveMinQuorum manifest.quorum requiredQuorum
    let cohorts := distinctCohorts approved
    let outDist := hasOutOfDistrict targetDistrict approved
    if approved.length < minQ then
      .pendingQuorum
    else if manifest.requireCrossCohort && cohorts.length < 2 then
      .pendingQuorum
    else if targetDistrict != "" && !outDist then
      .pendingQuorum
    else
      .approvedCoolingOff

/-- Exact integer-minutes mirror of `evaluate_cooling_off_promotion` (e.g. 24h = 1440 min). -/
def evaluateCoolingOffPromotion
    (qStatus : QuorumStatus)
    (alreadyInCoolingOff : Bool)
    (hasMarkerTimestamp : Bool)
    (elapsedMinutes : Nat)
    (coolingOffMinutes : Nat) : PromotionDecision :=
  match qStatus with
  | .disputedEscalateStewards => .disputedEscalateStewards
  | .pendingQuorum => .pendingQuorum
  | .approvedCoolingOff =>
    if !alreadyInCoolingOff then
      .enterCoolingOff
    else if !hasMarkerTimestamp || elapsedMinutes < coolingOffMinutes then
      .awaitingCoolingOffWindow
    else
      .promoteReadyForMerge

/-- Invariant 1: Effective quorum floor is never less than 2 verifiers. -/
theorem effectiveMinQuorum_at_least_two (mq rq : Nat) :
    2 ≤ effectiveMinQuorum mq rq := by
  unfold effectiveMinQuorum
  omega

/-- Invariant 2: Unregistered or suspended commenters cannot alter approvals or disputes. -/
theorem unregistered_or_suspended_comment_noop
    (roster : List Verifier)
    (submitterUserId : Nat)
    (tally : VoteTally)
    (c : QuorumComment)
    (hUnreg : lookupActiveVerifier roster c.userId = none) :
    processComment roster submitterUserId tally c = tally := by
  simp [processComment, hUnreg]

/-- Invariant 3: Self-verification (`c.userId = submitterUserId`) is strictly a no-op on approvals. -/
theorem self_verify_never_mutates_tally
    (roster : List Verifier)
    (submitterUserId : Nat)
    (tally : VoteTally)
    (hSelf : c = { userId := submitterUserId, cmd := .verify }) :
    processComment roster submitterUserId tally c = tally := by
  subst hSelf
  unfold processComment
  cases lookupActiveVerifier roster submitterUserId with
  | none => rfl
  | some v => simp

/-- Invariant 4: Any active `/dispute` veto unconditionally freezes approval into steward escalation. -/
theorem single_dispute_veto_blocks_approval
    (manifest : VerifierManifest)
    (targetDistrict : String)
    (requiredQuorum : Nat)
    (tally : VoteTally)
    (d : Nat × String)
    (ds : List (Nat × String))
    (hDispute : tally.disputes = d :: ds) :
    evaluateQuorumFromTally manifest targetDistrict requiredQuorum tally =
      .disputedEscalateStewards := by
  simp [evaluateQuorumFromTally, hDispute]

/-- Invariant 5: Sub-quorum approval count can never enter `approvedCoolingOff`. -/
theorem sub_quorum_never_approved
    (manifest : VerifierManifest)
    (targetDistrict : String)
    (requiredQuorum : Nat)
    (tally : VoteTally)
    (hSub : tally.approvals.length <
      effectiveMinQuorum manifest.quorum requiredQuorum) :
    evaluateQuorumFromTally manifest targetDistrict requiredQuorum tally ≠
      .approvedCoolingOff := by
  unfold evaluateQuorumFromTally
  cases hDisp : tally.disputes.isEmpty <;> simp [hSub]

/-- Invariant 6: A single-cohort cabal (fewer than 2 cohorts when `requireCrossCohort = true`)
    can never reach `approvedCoolingOff`, regardless of how many same-cohort verifiers vote. -/
theorem single_cohort_cabal_never_approved
    (manifest : VerifierManifest)
    (targetDistrict : String)
    (requiredQuorum : Nat)
    (tally : VoteTally)
    (hReqCross : manifest.requireCrossCohort = true)
    (hSingleCohort : (distinctCohorts (tally.approvals.map Prod.snd)).length < 2) :
    evaluateQuorumFromTally manifest targetDistrict requiredQuorum tally ≠
      .approvedCoolingOff := by
  unfold evaluateQuorumFromTally
  cases hDisp : tally.disputes.isEmpty with
  | false => simp
  | true =>
    simp only [Bool.not_true, Bool.false_eq_true, ↓reduceIte]
    by_cases hSub : tally.approvals.length <
        effectiveMinQuorum manifest.quorum requiredQuorum
    · simp [hSub]
    · simp [hSub, hReqCross, hSingleCohort]

/-- Invariant 7: For any district-scoped report, purely in-district verifiers cannot reach
    `approvedCoolingOff` without at least one out-of-district verifier. -/
theorem in_district_only_never_approved
    (manifest : VerifierManifest)
    (targetDistrict : String)
    (requiredQuorum : Nat)
    (tally : VoteTally)
    (hScoped : targetDistrict ≠ "")
    (hNoOut : hasOutOfDistrict targetDistrict (tally.approvals.map Prod.snd) = false) :
    evaluateQuorumFromTally manifest targetDistrict requiredQuorum tally ≠
      .approvedCoolingOff := by
  unfold evaluateQuorumFromTally
  cases hDisp : tally.disputes.isEmpty with
  | false => simp
  | true =>
    simp only [Bool.not_true, Bool.false_eq_true, ↓reduceIte]
    by_cases hSub : tally.approvals.length <
        effectiveMinQuorum manifest.quorum requiredQuorum
    · simp [hSub]
    · by_cases hCross : manifest.requireCrossCohort = true ∧
          (distinctCohorts (tally.approvals.map Prod.snd)).length < 2
      · simp [hSub, hCross]
      · simp [hSub, hCross, hScoped, hNoOut]

/-- Invariant 8: Before the full 24h cooling-off window has elapsed (`elapsedMinutes < coolingOffMinutes`),
    promotion to `promoteReadyForMerge` is impossible. -/
theorem early_cooling_off_not_promoted
    (qStatus : QuorumStatus)
    (alreadyInCoolingOff hasMarkerTimestamp : Bool)
    (elapsedMinutes coolingOffMinutes : Nat)
    (hBeforeWindow : elapsedMinutes < coolingOffMinutes) :
    evaluateCoolingOffPromotion qStatus alreadyInCoolingOff hasMarkerTimestamp
      elapsedMinutes coolingOffMinutes ≠ .promoteReadyForMerge := by
  unfold evaluateCoolingOffPromotion
  cases qStatus <;> cases alreadyInCoolingOff <;> cases hasMarkerTimestamp <;> simp [hBeforeWindow]

/-- Invariant 9 (Full Soundness Converse): Final promotion (`promoteReadyForMerge`) guarantees
    zero active disputes, quorum >= 2 (and >= manifest/required quorum), cross-cohort independence,
    out-of-district independence, prior cooling-off entry, valid timestamp marker, and full
    elapsed cooling-off duration. -/
theorem promote_ready_for_merge_soundness
    (manifest : VerifierManifest)
    (targetDistrict : String)
    (requiredQuorum : Nat)
    (tally : VoteTally)
    (alreadyInCoolingOff hasMarkerTimestamp : Bool)
    (elapsedMinutes coolingOffMinutes : Nat)
    (hPromoted :
      evaluateCoolingOffPromotion
        (evaluateQuorumFromTally manifest targetDistrict requiredQuorum tally)
        alreadyInCoolingOff
        hasMarkerTimestamp
        elapsedMinutes
        coolingOffMinutes = .promoteReadyForMerge) :
    tally.disputes = [] ∧
    effectiveMinQuorum manifest.quorum requiredQuorum ≤
      tally.approvals.length ∧
    2 ≤ tally.approvals.length ∧
    (manifest.requireCrossCohort = true →
      2 ≤ (distinctCohorts (tally.approvals.map Prod.snd)).length) ∧
    (targetDistrict ≠ "" →
      hasOutOfDistrict targetDistrict (tally.approvals.map Prod.snd) = true) ∧
    alreadyInCoolingOff = true ∧
    hasMarkerTimestamp = true ∧
    coolingOffMinutes ≤ elapsedMinutes := by
  unfold evaluateCoolingOffPromotion at hPromoted
  cases hQ : evaluateQuorumFromTally manifest targetDistrict requiredQuorum tally with
  | pendingQuorum => simp [hQ] at hPromoted
  | disputedEscalateStewards => simp [hQ] at hPromoted
  | approvedCoolingOff =>
    simp only [hQ] at hPromoted
    cases alreadyInCoolingOff with
    | false => simp at hPromoted
    | true =>
      cases hasMarkerTimestamp with
      | false => simp at hPromoted
      | true =>
        by_cases hEl : elapsedMinutes < coolingOffMinutes
        · simp [hEl] at hPromoted
        · unfold evaluateQuorumFromTally at hQ
          cases hDispEmpty : tally.disputes with
          | cons d ds => simp [hDispEmpty] at hQ
          | nil =>
            simp only [hDispEmpty, List.isEmpty_nil, Bool.not_true, Bool.false_eq_true, List.length_map, ↓reduceIte] at hQ
            by_cases hSub : tally.approvals.length <
                effectiveMinQuorum manifest.quorum requiredQuorum
            · simp [hSub] at hQ
            · simp only [hSub, ↓reduceIte] at hQ
              have hMin2 := effectiveMinQuorum_at_least_two manifest.quorum requiredQuorum
              refine ⟨rfl, by omega, by omega, ?_, ?_, rfl, rfl, by omega⟩
              · intro hReq
                by_cases hCoh : (distinctCohorts (tally.approvals.map Prod.snd)).length < 2
                · simp [hReq, hCoh] at hQ
                · omega
              · intro hDist
                cases hOut : hasOutOfDistrict targetDistrict (tally.approvals.map Prod.snd) with
                | true => rfl
                | false =>
                  by_cases hCross : manifest.requireCrossCohort = true ∧
                      (distinctCohorts (tally.approvals.map Prod.snd)).length < 2
                  · simp [hCross] at hQ
                  · simp [hCross, hDist, hOut] at hQ

end AshareeriQuorumProofs
