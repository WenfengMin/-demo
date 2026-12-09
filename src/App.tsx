import { useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, signOut, User } from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  addDoc,
} from 'firebase/firestore';
import {
  auth,
  db,
  handleFirestoreError,
  OperationType,
} from './firebase';
import { Sidebar, ActiveTab, UiThemePreset } from './components/Sidebar';
import { Workbench } from './components/Workbench';
import { RulesAndSkills } from './components/RulesAndSkills';
import { ReportsAndEval } from './components/ReportsAndEval';
import { AuthGate } from './components/AuthGate';
import { RolePermissionsView } from './components/RolePermissionsView';
import {
  INITIAL_CANDIDATE_RULES,
  INITIAL_CONTRACTS,
  INITIAL_KNOWLEDGE_DOCS,
  INITIAL_MODULAR_SKILLS,
  INITIAL_OUR_PARTIES,
  INITIAL_REFERENCE_DOCS,
  INITIAL_REVIEW_SCHEMES,
  INITIAL_RULES,
  INITIAL_RULE_PACKAGES,
  INITIAL_TEMPLATES,
} from './data/mockContracts';
import {
  CandidateRule,
  ContractItem,
  ContractMaterialType,
  ContractTemplateSpec,
  KnowledgeDocSpec,
  ModularSkillSpec,
  OurPartySpec,
  ReferenceDocSpec,
  ReviewFinding,
  ReviewRule,
  ReviewSchemeSpec,
  RulePackageSpec,
} from './types/contract';
import {
  AuditLogEntry,
  ROLE_DEFINITIONS,
  UserProfile,
  UserRole,
} from './types/auth';

export function App() {
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [loadingAuth, setLoadingAuth] = useState(true);
  const [previewRole, setPreviewRole] = useState<UserRole | null>(null);

  const [activeTab, setActiveTab] = useState<ActiveTab>('workbench');
  const [workbenchViewMode, setWorkbenchViewMode] = useState<'list' | 'detail'>('list');
  const [uiTheme, setUiTheme] = useState<UiThemePreset>(() => {
    try {
      const saved = window.localStorage.getItem('contract_workbench_theme_v1');
      if (saved === 'default' || saved === 'scheme-a' || saved === 'scheme-b' || saved === 'scheme-c') {
        return saved;
      }
    } catch {
      // ignore storage access issues
    }
    return 'scheme-a';
  });

  const handleChangeUiTheme = (next: UiThemePreset) => {
    setUiTheme(next);
    try {
      window.localStorage.setItem('contract_workbench_theme_v1', next);
    } catch {
      // ignore storage access issues
    }
  };
  const [contracts, setContracts] = useState<ContractItem[]>(INITIAL_CONTRACTS);
  const [selectedContractId, setSelectedContractId] = useState<string>(
    INITIAL_CONTRACTS[0].id
  );
  const [rules, setRules] = useState<ReviewRule[]>(INITIAL_RULES);
  const [candidates, setCandidates] = useState<CandidateRule[]>(
    INITIAL_CANDIDATE_RULES
  );
  const [skills, setSkills] = useState<ModularSkillSpec[]>(
    INITIAL_MODULAR_SKILLS
  );
  const [templates, setTemplates] = useState<ContractTemplateSpec[]>(
    INITIAL_TEMPLATES
  );
  const [referenceDocs, setReferenceDocs] = useState<ReferenceDocSpec[]>(
    INITIAL_REFERENCE_DOCS
  );
  const [ourParties, setOurParties] = useState<OurPartySpec[]>(INITIAL_OUR_PARTIES);
  const [rulePackages, setRulePackages] = useState<RulePackageSpec[]>(INITIAL_RULE_PACKAGES);
  const [schemes, setSchemes] = useState<ReviewSchemeSpec[]>(INITIAL_REVIEW_SCHEMES);
  const [knowledgeDocs, setKnowledgeDocs] = useState<KnowledgeDocSpec[]>(INITIAL_KNOWLEDGE_DOCS);
  const [usersList, setUsersList] = useState<UserProfile[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);

  // Auth listener
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (!user) {
        setUserProfile(null);
        setPreviewRole(null);
        setLoadingAuth(false);
        return;
      }

      try {
        const snap = await getDoc(doc(db, 'users', user.uid));
        if (snap.exists()) {
          const data = snap.data() as Omit<UserProfile, 'uid'>;
          const profile: UserProfile = {
            uid: user.uid,
            displayName: data.displayName,
            department: data.department,
            role: data.role,
            requestedRole: data.requestedRole,
            status: data.status,
            email: user.email || undefined,
          };
          setUserProfile(profile);
          setPreviewRole(profile.role);
        } else {
          setUserProfile(null);
          setPreviewRole(null);
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.GET, `users/${user.uid}`);
      } finally {
        setLoadingAuth(false);
      }
    });
    return () => unsub();
  }, []);

  const effectiveRole: UserRole = useMemo(() => {
    if (!userProfile) return 'initiator';
    if (userProfile.role === 'admin' && previewRole) return previewRole;
    return userProfile.role;
  }, [userProfile, previewRole]);

  // Firestore real-time listeners once authenticated and registered
  useEffect(() => {
    if (!firebaseUser || !userProfile) return;

    const unsubs: (() => void)[] = [];

    // 1. Listen to own profile updates (e.g. if admin upgrades my role)
    unsubs.push(
      onSnapshot(
        doc(db, 'users', userProfile.uid),
        (snap) => {
          if (snap.exists()) {
            const d = snap.data();
            setUserProfile((prev) =>
              prev
                ? {
                    ...prev,
                    role: d.role,
                    requestedRole: d.requestedRole,
                    status: d.status,
                    displayName: d.displayName,
                    department: d.department,
                  }
                : null
            );
          }
        },
        (err) => handleFirestoreError(err, OperationType.GET, `users/${userProfile.uid}`)
      )
    );

    // 2. If Admin, listen to all users
    if (userProfile.role === 'admin') {
      unsubs.push(
        onSnapshot(
          collection(db, 'users'),
          (snap) => {
            const list: UserProfile[] = snap.docs.map((d) => {
              const data = d.data();
              return {
                uid: d.id,
                displayName: data.displayName,
                department: data.department,
                role: data.role,
                requestedRole: data.requestedRole,
                status: data.status,
              };
            });
            setUsersList(list);
          },
          (err) => handleFirestoreError(err, OperationType.LIST, 'users')
        )
      );
    }

    // 3. If Legal Lead or Admin, listen to audit_logs
    if (userProfile.role === 'admin' || userProfile.role === 'legal_lead') {
      unsubs.push(
        onSnapshot(
          query(collection(db, 'audit_logs'), orderBy('createdAt', 'desc')),
          (snap) => {
            const logs: AuditLogEntry[] = snap.docs.map((d) => {
              const data = d.data();
              const ts = data.createdAt as Timestamp | null;
              return {
                id: d.id,
                actorUid: data.actorUid,
                actorName: data.actorName,
                actorRole: data.actorRole,
                action: data.action,
                targetType: data.targetType,
                targetId: data.targetId,
                detail: data.detail,
                createdAtLabel: ts
                  ? ts.toDate().toLocaleString('zh-CN', { hour12: false })
                  : '刚刚',
              };
            });
            setAuditLogs(logs);
          },
          (err) => handleFirestoreError(err, OperationType.LIST, 'audit_logs')
        )
      );
    }

    // 4. Listen to contracts created/persisted in Firestore (scoped by role)
    const contractsQuery =
      userProfile.role === 'initiator'
        ? query(
            collection(db, 'contracts'),
            where('ownerId', '==', userProfile.uid)
          )
        : collection(db, 'contracts');

    unsubs.push(
      onSnapshot(
        contractsQuery,
        (snap) => {
          if (snap.empty) return;
          setContracts((prev) => {
            const merged = [...prev];
            snap.docs.forEach((docSnap) => {
              const data = docSnap.data();
              const idx = merged.findIndex((c) => c.id === docSnap.id);
              if (idx >= 0) {
                merged[idx] = {
                  ...merged[idx],
                  status: data.status,
                  finalDecision: data.finalDecision,
                  finalApprovedBy: data.finalApprovedBy,
                  ownerId: data.ownerId,
                };
              } else {
                // Newly added contract stored in Firestore
                merged.unshift({
                  ...INITIAL_CONTRACTS[0],
                  id: docSnap.id,
                  contractNo: data.contractNo,
                  title: data.title,
                  counterparty: data.counterparty,
                  category: data.category,
                  ruleSetVersion: `${data.category} v3.2`,
                  pages: data.pages,
                  submittedAt: '2026-11-25',
                  submitter: `${data.submitterName}（${data.department}）`,
                  ownerId: data.ownerId,
                  department: data.department,
                  status: data.status,
                  aiDurationMin: data.aiDurationMin,
                  finalDecision: data.finalDecision,
                  finalApprovedBy: data.finalApprovedBy,
                });
              }
            });
            return merged;
          });
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'contracts')
      )
    );

    // 5. Listen to rules & skills overrides
    unsubs.push(
      onSnapshot(
        collection(db, 'rules'),
        (snap) => {
          if (snap.empty) return;
          setRules((prev) => {
            const map = new Map(prev.map((r) => [r.id, r]));
            snap.docs.forEach((d) => {
              const data = d.data();
              const existing = map.get(d.id);
              map.set(d.id, {
                id: d.id,
                name: data.name,
                category: data.category,
                riskTag: data.riskTag ?? existing?.riskTag ?? '合规审查',
                severity: data.severity,
                hitCount30d: data.hitCount30d ?? existing?.hitCount30d ?? 0,
                acceptRate: data.acceptRate ?? existing?.acceptRate ?? 100,
                version: data.version,
                enabled: data.enabled,
                basis: data.basis,
                standardText: data.standardText,
                skillModule: data.skillModule,
              });
            });
            return Array.from(map.values());
          });
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'rules')
      )
    );

    unsubs.push(
      onSnapshot(
        collection(db, 'skills'),
        (snap) => {
          if (snap.empty) return;
          setSkills((prev) =>
            prev.map((sk) => {
              const match = snap.docs.find((d) => d.id === sk.id);
              return match ? { ...sk, enabled: Boolean(match.data().enabled) } : sk;
            })
          );
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'skills')
      )
    );

    if (
      userProfile.role === 'legal_reviewer' ||
      userProfile.role === 'legal_lead'
    ) {
      unsubs.push(
        onSnapshot(
          collection(db, 'candidate_rules'),
          (snap) => {
            if (snap.empty) return;
            setCandidates((prev) => {
              const map = new Map(prev.map((c) => [c.id, c]));
              snap.docs.forEach((d) => {
                const data = d.data();
                map.set(d.id, {
                  id: d.id,
                  title: data.title,
                  category: data.category,
                  sourceCount: data.sourceCount,
                  sampleReason: data.sampleReason,
                  suggestedRule: data.suggestedRule,
                  status: data.status,
                });
              });
              return Array.from(map.values());
            });
          },
          (err) => handleFirestoreError(err, OperationType.LIST, 'candidate_rules')
        )
      );
    }

    return () => {
      unsubs.forEach((fn) => fn());
    };
  }, [firebaseUser, userProfile?.uid, userProfile?.role]);

  // Helper: write audit log entry
  const writeAuditLog = async (
    action: string,
    targetType: AuditLogEntry['targetType'],
    targetId: string,
    detail: string
  ) => {
    if (!userProfile) return;
    try {
      await addDoc(collection(db, 'audit_logs'), {
        actorUid: userProfile.uid,
        actorName: userProfile.displayName,
        actorRole: userProfile.role,
        action: action.slice(0, 120),
        targetType,
        targetId: targetId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128),
        detail: detail.slice(0, 400),
        createdAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'audit_logs');
    }
  };

  // Ensure contract doc exists in Firestore before updating subcollection / status
  const ensureContractDocInFirestore = async (contract: ContractItem) => {
    if (!userProfile) return;
    const ref = doc(db, 'contracts', contract.id);
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        id: contract.id,
        contractNo: contract.contractNo,
        title: contract.title,
        counterparty: contract.counterparty,
        category: contract.category,
        pages: contract.pages,
        ownerId: contract.ownerId || userProfile.uid,
        submitterName: userProfile.displayName,
        department: contract.department || userProfile.department,
        status: contract.status,
        aiDurationMin: contract.aiDurationMin,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  };

  // Gate if unauthenticated or profile incomplete
  if (loadingAuth || !firebaseUser || !userProfile) {
    return (
      <AuthGate
        firebaseUser={firebaseUser}
        userProfile={userProfile}
        loadingAuth={loadingAuth}
        onProfileCreated={(profile) => {
          setUserProfile(profile);
          setPreviewRole(profile.role);
        }}
      />
    );
  }

  const pendingContractsCount = contracts.filter((c) => {
    if (effectiveRole === 'initiator' && c.ownerId !== userProfile.uid) {
      return false;
    }
    return c.status !== '已完成';
  }).length;
  const pendingCandidateCount = candidates.filter(
    (c) => c.status === '待确认'
  ).length;

  const handleOpenWorkbench = (contractId: string) => {
    setSelectedContractId(contractId);
    setWorkbenchViewMode('detail');
    setActiveTab('workbench');
  };

  const handleAddContract = async (newContract: ContractItem) => {
    setContracts((prev) => [newContract, ...prev]);
    try {
      await setDoc(doc(db, 'contracts', newContract.id), {
        id: newContract.id,
        contractNo: newContract.contractNo,
        title: newContract.title,
        counterparty: newContract.counterparty,
        category: newContract.category,
        pages: newContract.pages,
        ownerId: userProfile.uid,
        submitterName: userProfile.displayName,
        department: userProfile.department,
        status: newContract.status,
        aiDurationMin: newContract.aiDurationMin,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await writeAuditLog(
        '发起合同 AI 初审',
        'contract',
        newContract.id,
        `提交《${newContract.title}》（${newContract.contractNo}）`
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `contracts/${newContract.id}`);
    }
  };

  const handleUpdateFinding = async (
    contractId: string,
    findingId: string,
    updates: Partial<ReviewFinding>
  ) => {
    const targetContract = contracts.find((c) => c.id === contractId);
    setContracts((prev) =>
      prev.map((c) => {
        if (c.id !== contractId) return c;
        const nextFindings = c.findings.map((f) =>
          f.id === findingId ? { ...f, ...updates } : f
        );
        const allDone = nextFindings.every((f) => f.disposition !== '待处置');
        return {
          ...c,
          findings: nextFindings,
          status:
            c.status === '已完成'
              ? '已完成'
              : allDone
              ? '待终审放行'
              : '待人工复核',
        };
      })
    );

    if (
      userProfile.role === 'legal_reviewer' ||
      userProfile.role === 'legal_lead' ||
      userProfile.role === 'admin'
    ) {
      try {
        if (targetContract) {
          await ensureContractDocInFirestore(targetContract);
        }
        const dispRef = doc(db, 'contracts', contractId, 'dispositions', findingId);
        const dispSnap = await getDoc(dispRef);
        const payload: Record<string, unknown> = {
          contractId,
          findingId,
          disposition: updates.disposition || '待处置',
          reviewerUid: userProfile.uid,
          reviewerName: userProfile.displayName,
          updatedAt: serverTimestamp(),
        };
        if (updates.editedSuggestion !== undefined) {
          payload.editedSuggestion = updates.editedSuggestion.slice(0, 1000);
        }
        if (updates.rejectionReason !== undefined) {
          payload.rejectionReason = updates.rejectionReason.slice(0, 200);
        }
        if (!dispSnap.exists()) {
          payload.createdAt = serverTimestamp();
          await setDoc(dispRef, payload);
        } else {
          await updateDoc(dispRef, payload);
        }
      } catch (err) {
        handleFirestoreError(
          err,
          OperationType.WRITE,
          `contracts/${contractId}/dispositions/${findingId}`
        );
      }
    }
  };

  const handlePromoteManualFindingToCandidate = async (
    contractTitle: string,
    finding: ReviewFinding
  ) => {
    const targetContract = contracts.find((c) => c.title === contractTitle);
    const newId = `cand-${Date.now().toString().slice(-4)}`;
    const newCandidate: CandidateRule = {
      id: newId,
      title: `漏审补录：${finding.title}`,
      category: targetContract?.category || '采购类',
      sourceCount: 1,
      sampleReason: `来自《${contractTitle}》${finding.clauseRef} 人工补录修订：${finding.rationale}`,
      suggestedRule: finding.editedSuggestion || finding.suggestedText,
      status: '待确认',
    };

    setCandidates((prev) => [newCandidate, ...prev]);

    if (userProfile.role === 'legal_reviewer' || userProfile.role === 'legal_lead') {
      try {
        await setDoc(doc(db, 'candidate_rules', newId), {
          id: newId,
          title: newCandidate.title.slice(0, 120),
          category: newCandidate.category,
          sourceCount: 1,
          sampleReason: newCandidate.sampleReason.slice(0, 400),
          suggestedRule: newCandidate.suggestedRule.slice(0, 600),
          status: '待确认',
          submittedBy: userProfile.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `candidate_rules/${newId}`);
      }
    }
  };

  const handleAddManualFinding = async (
    contractId: string,
    finding: ReviewFinding,
    alsoPromoteToCandidate = false
  ) => {
    const targetContract = contracts.find((c) => c.id === contractId);
    setContracts((prev) =>
      prev.map((c) => {
        if (c.id !== contractId) return c;
        const nextFindings = [...c.findings, finding];
        const allDone = nextFindings.every((f) => f.disposition !== '待处置');
        return {
          ...c,
          findings: nextFindings,
          status:
            c.status === '已完成'
              ? '已完成'
              : allDone
              ? '待终审放行'
              : '待人工复核',
          auditTrail: [
            ...c.auditTrail,
            {
              time: '刚刚',
              actor: '人工',
              action: '补充条款修订（AI 漏审补录）',
              detail: `${userProfile.displayName} 对「${finding.clauseRef}」补充修订：${finding.title}`,
            },
          ],
        };
      })
    );

    if (alsoPromoteToCandidate && targetContract) {
      await handlePromoteManualFindingToCandidate(targetContract.title, finding);
    }

    if (
      userProfile.role === 'legal_reviewer' ||
      userProfile.role === 'legal_lead' ||
      userProfile.role === 'admin'
    ) {
      try {
        if (targetContract) {
          await ensureContractDocInFirestore(targetContract);
        }
        const dispRef = doc(db, 'contracts', contractId, 'dispositions', finding.id);
        await setDoc(dispRef, {
          contractId,
          findingId: finding.id,
          disposition: finding.disposition,
          editedSuggestion: (finding.editedSuggestion || finding.suggestedText).slice(0, 1000),
          reviewerUid: userProfile.uid,
          reviewerName: userProfile.displayName,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        await writeAuditLog(
          '人工补充条款修订',
          'contract',
          contractId,
          `对「${finding.clauseRef}」补充修订：${finding.title}`
        );
      } catch (err) {
        handleFirestoreError(
          err,
          OperationType.CREATE,
          `contracts/${contractId}/dispositions/${finding.id}`
        );
      }
    }
  };

  const handleDeleteManualFinding = (contractId: string, findingId: string) => {
    setContracts((prev) =>
      prev.map((c) => {
        if (c.id !== contractId) return c;
        const nextFindings = c.findings.filter(
          (f) => !(f.id === findingId && f.source === 'manual')
        );
        const allDone =
          nextFindings.length > 0 &&
          nextFindings.every((f) => f.disposition !== '待处置');
        return {
          ...c,
          findings: nextFindings,
          status:
            c.status === '已完成'
              ? '已完成'
              : allDone
              ? '待终审放行'
              : '待人工复核',
        };
      })
    );
  };

  const handleFinalSignOff = async (contractId: string) => {
    const target = contracts.find((c) => c.id === contractId);
    if (!target) return;
    setContracts((prev) =>
      prev.map((c) =>
        c.id === contractId
          ? {
              ...c,
              status: '已完成',
              finalDecision: '批准修订后签署',
              finalApprovedBy: userProfile.displayName,
            }
          : c
      )
    );

    if (userProfile.role === 'legal_lead' || userProfile.role === 'admin') {
      try {
        await ensureContractDocInFirestore(target);
        await updateDoc(doc(db, 'contracts', contractId), {
          status: '已完成',
          finalDecision: '批准修订后签署',
          finalApprovedBy: userProfile.displayName,
          updatedAt: serverTimestamp(),
        });
        await writeAuditLog(
          '法务主管终审放行',
          'contract',
          contractId,
          `完成《${target.title}》终审放行，结论已锁定归档`
        );
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `contracts/${contractId}`);
      }
    }
  };

  const handleRecordRejectionToRules = async (
    contractTitle: string,
    finding: ReviewFinding,
    reason: string
  ) => {
    const newId = `cand-${Date.now().toString().slice(-4)}`;
    setCandidates((prev) => {
      const existing = prev.find((c) => c.title.includes(finding.ruleName));
      if (existing) {
        return prev.map((c) =>
          c.id === existing.id
            ? {
                ...c,
                sourceCount: c.sourceCount + 1,
                sampleReason: `最新反馈（${contractTitle}）：${reason}`,
                status: '待确认',
              }
            : c
        );
      }
      const newCandidate: CandidateRule = {
        id: newId,
        title: `优化边界：${finding.ruleName}`,
        category: '采购类',
        sourceCount: 1,
        sampleReason: `来自《${contractTitle}》${finding.clauseRef} 不采纳理由：「${reason}」`,
        suggestedRule: `针对「${finding.title}」场景，当满足「${reason}」时自动豁免或降级提示。`,
        status: '待确认',
      };
      return [newCandidate, ...prev];
    });

    if (userProfile.role === 'legal_reviewer' || userProfile.role === 'legal_lead') {
      try {
        await setDoc(doc(db, 'candidate_rules', newId), {
          id: newId,
          title: `优化边界：${finding.ruleName}`.slice(0, 120),
          category: '采购类',
          sourceCount: 1,
          sampleReason: `来自《${contractTitle}》${finding.clauseRef} 不采纳理由：「${reason}」`.slice(0, 400),
          suggestedRule: `针对「${finding.title}」场景，当满足「${reason}」时自动豁免或降级提示。`.slice(0, 600),
          status: '待确认',
          submittedBy: userProfile.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `candidate_rules/${newId}`);
      }
    }
  };

  const handleToggleRule = async (ruleId: string) => {
    const target = rules.find((r) => r.id === ruleId);
    if (!target) return;
    const nextEnabled = !target.enabled;
    setRules((prev) =>
      prev.map((r) => (r.id === ruleId ? { ...r, enabled: nextEnabled } : r))
    );

    if (userProfile.role === 'legal_lead' || userProfile.role === 'admin') {
      try {
        const ref = doc(db, 'rules', ruleId);
        const snap = await getDoc(ref);
        if (!snap.exists()) {
          await setDoc(ref, {
            id: target.id,
            name: target.name,
            category: target.category,
            riskTag: target.riskTag,
            severity: target.severity,
            hitCount30d: target.hitCount30d,
            acceptRate: target.acceptRate,
            version: target.version,
            enabled: nextEnabled,
            basis: target.basis,
            standardText: target.standardText,
            skillModule: target.skillModule,
            updatedBy: userProfile.uid,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } else {
          await updateDoc(ref, {
            enabled: nextEnabled,
            updatedBy: userProfile.uid,
            updatedAt: serverTimestamp(),
          });
        }
        await writeAuditLog(
          nextEnabled ? '启用审查规则' : '停用审查规则',
          'rule',
          ruleId,
          `${target.name}（${ruleId}）`
        );
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `rules/${ruleId}`);
      }
    }
  };

  const handleAddRule = async (rule: ReviewRule) => {
    setRules((prev) => [rule, ...prev]);
    if (userProfile.role === 'legal_lead' || userProfile.role === 'admin') {
      try {
        await setDoc(doc(db, 'rules', rule.id), {
          id: rule.id,
          name: rule.name,
          category: rule.category,
          riskTag: rule.riskTag,
          severity: rule.severity,
          hitCount30d: rule.hitCount30d,
          acceptRate: rule.acceptRate,
          version: rule.version,
          enabled: rule.enabled,
          basis: rule.basis,
          standardText: rule.standardText,
          skillModule: rule.skillModule,
          updatedBy: userProfile.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        await writeAuditLog('发布新审查规则', 'rule', rule.id, rule.name);
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `rules/${rule.id}`);
      }
    }
  };

  const handleAcceptCandidate = async (candidateId: string) => {
    const target = candidates.find((c) => c.id === candidateId);
    if (!target) return;
    setCandidates((prev) =>
      prev.map((c) => (c.id === candidateId ? { ...c, status: '已入库' } : c))
    );
    const createdRule: ReviewRule = {
      id: `R-${String(rules.length + 50).padStart(3, '0')}`,
      name: target.title,
      category: target.category,
      riskTag: target.title.includes('管辖') || target.title.includes('仲裁') ? '争议解决' : '价款与支付',
      severity: '低风险',
      hitCount30d: target.sourceCount,
      acceptRate: 92,
      version: 'v1.0',
      enabled: true,
      basis: '工作台法务复核闭环沉淀',
      standardText: target.suggestedRule,
      skillModule: '商务与付款 Skill',
    };
    await handleAddRule(createdRule);
  };

  const handleDismissCandidate = (candidateId: string) => {
    setCandidates((prev) =>
      prev.map((c) => (c.id === candidateId ? { ...c, status: '已忽略' } : c))
    );
  };

  const handleToggleSkill = async (skillId: string) => {
    const target = skills.find((s) => s.id === skillId);
    if (!target) return;
    const nextEnabled = !target.enabled;
    setSkills((prev) =>
      prev.map((s) => (s.id === skillId ? { ...s, enabled: nextEnabled } : s))
    );

    if (userProfile.role === 'admin') {
      try {
        const ref = doc(db, 'skills', skillId);
        const snap = await getDoc(ref);
        if (!snap.exists()) {
          await setDoc(ref, {
            id: target.id,
            name: target.name,
            enabled: nextEnabled,
            updatedBy: userProfile.uid,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } else {
          await updateDoc(ref, {
            enabled: nextEnabled,
            updatedBy: userProfile.uid,
            updatedAt: serverTimestamp(),
          });
        }
        await writeAuditLog(
          nextEnabled ? '开启专精 Skill 模块' : '关闭专精 Skill 模块',
          'skill',
          skillId,
          target.name
        );
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `skills/${skillId}`);
      }
    }
  };

  const handleAssignUserRole = async (targetUid: string, newRole: UserRole) => {
    try {
      await updateDoc(doc(db, 'users', targetUid), {
        role: newRole,
        status: 'active',
        updatedAt: serverTimestamp(),
      });
      await writeAuditLog(
        '变更成员角色权限',
        'user',
        targetUid,
        `已授权角色为「${ROLE_DEFINITIONS[newRole].shortLabel}」`
      );
      if (targetUid === userProfile.uid) {
        setUserProfile((prev) =>
          prev ? { ...prev, role: newRole, status: 'active' } : null
        );
        setPreviewRole(newRole);
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `users/${targetUid}`);
    }
  };

  const handleAddTemplate = (tpl: ContractTemplateSpec) => {
    setTemplates((prev) => [tpl, ...prev]);
  };

  const handleAddReferenceDoc = (docItem: ReferenceDocSpec) => {
    setReferenceDocs((prev) => [docItem, ...prev]);
  };

  const handleSaveKnowledgeDoc = (docItem: KnowledgeDocSpec) => {
    setKnowledgeDocs((prev) => {
      const idx = prev.findIndex(
        (d) => d.id === docItem.id || d.filePath.toLowerCase() === docItem.filePath.toLowerCase()
      );
      if (idx >= 0) {
        return prev.map((d, i) => (i === idx ? { ...docItem, id: d.id } : d));
      }
      return [docItem, ...prev];
    });
  };

  const handleUpdateRule = (updated: ReviewRule) => {
    setRules((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
  };

  const handleBatchImportRules = (imported: ReviewRule[]) => {
    setRules((prev) => {
      const existingIds = new Set(prev.map((r) => r.id));
      const fresh = imported.filter((r) => !existingIds.has(r.id));
      return [...fresh, ...prev];
    });
  };

  const handleSaveOurParty = (party: OurPartySpec) => {
    setOurParties((prev) => {
      const idx = prev.findIndex((p) => p.id === party.id);
      if (idx >= 0) {
        return prev.map((p) => (p.id === party.id ? party : p));
      }
      return [party, ...prev];
    });
  };

  const handleSaveRulePackage = (pkg: RulePackageSpec, selectedRuleIds?: string[]) => {
    setRulePackages((prev) => {
      const idx = prev.findIndex((p) => p.id === pkg.id);
      if (idx >= 0) {
        return prev.map((p) => (p.id === pkg.id ? pkg : p));
      }
      return [pkg, ...prev];
    });
    if (selectedRuleIds) {
      const pkgLabel = `${pkg.code} · ${pkg.name.replace('审查规则包', '')}`;
      const selectedSet = new Set(selectedRuleIds);
      setRules((prev) =>
        prev.map((r) => {
          const wasInThisPkg = (r.rulePackage || '').startsWith(pkg.code);
          if (selectedSet.has(r.id)) {
            return { ...r, rulePackage: pkgLabel };
          }
          if (wasInThisPkg) {
            return {
              ...r,
              rulePackage: pkg.code === 'PKG-COMMON' ? '未归包' : 'PKG-COMMON · 通用基础',
            };
          }
          return r;
        })
      );
    }
  };

  const handleSaveScheme = (scheme: ReviewSchemeSpec) => {
    setSchemes((prev) => {
      const idx = prev.findIndex((s) => s.id === scheme.id || s.code === scheme.code);
      if (idx >= 0) {
        return prev.map((s) => (s.id === scheme.id || s.code === scheme.code ? scheme : s));
      }
      return [scheme, ...prev];
    });
  };

  const handleSupplementMaterial = (contractId: string, materialType: ContractMaterialType) => {
    setContracts((prev) =>
      prev.map((c) => {
        if (c.id !== contractId) return c;
        const newMatId = `sup-${Date.now()}`;
        const matName = `补传附件：${materialType}.pdf`;
        const nextMaterials = [
          ...(c.materials || []),
          { id: newMatId, name: matName, type: materialType, pages: 2, uploadedAt: '刚刚' },
        ];
        const nextMissing = (c.missingMaterials || []).filter((m) => m !== materialType);
        const nextChapters = c.chapters.some((ch) => (ch.materialName || '').includes(materialType))
          ? c.chapters
          : [
              ...c.chapters,
              {
                id: `${contractId}-sup-ch`,
                numberLabel: '补传附件',
                title: materialType,
                skillModule: 'PKG-IP-AUTH · 补传核验',
                materialId: newMatId,
                materialName: matName,
                clauses: [
                  {
                    id: `${contractId}-sup-cl`,
                    number: '附1.1',
                    text: '特别授权：受托方有权代为和解并代为收取侵权赔偿款、和解款项。',
                  },
                ],
              },
            ];
        const nextFindings = c.findings.map((f) =>
          f.resultStatus === '待核实'
            ? {
                ...f,
                resultStatus: '命中风险' as const,
                confidence: '高' as const,
                missingMaterialHint: undefined,
                title: f.title.includes('未上传')
                  ? '补传《授权委托书》核验：发现包含“代为收取侵权赔偿款”特别授权，与主协议冲突'
                  : f.title,
              }
            : f
        );
        return {
          ...c,
          materials: nextMaterials,
          missingMaterials: nextMissing,
          chapters: nextChapters,
          findings: nextFindings,
          status: nextMissing.length === 0 && c.status === '需业务补充' ? '待人工复核' : c.status,
          auditTrail: [
            ...c.auditTrail,
            {
              time: '刚刚',
              actor: '人工',
              action: `补传材料《${materialType}》并触发重检`,
              detail: '原「待核实」条款已完成跨文件复核并更新风险结论。',
            },
          ],
        };
      })
    );
  };

  const handleSwitchPreviewRole = (role: UserRole) => {
    setPreviewRole(role);
    if (role === 'initiator' && activeTab === 'rules') {
      setWorkbenchViewMode('list');
      setActiveTab('workbench');
    }
  };

  return (
    <div
      data-theme={uiTheme}
      className="theme-root h-screen overflow-hidden flex text-slate-900 print:h-auto print:overflow-visible"
    >
      <Sidebar
        activeTab={activeTab}
        onSelectTab={(tab) => {
          if (tab === 'workbench') {
            setWorkbenchViewMode('list');
          }
          setActiveTab(tab);
        }}
        pendingCount={pendingContractsCount}
        ruleCount={rules.length}
        candidateCount={pendingCandidateCount}
        userProfile={userProfile}
        effectiveRole={effectiveRole}
        onSwitchPreviewRole={handleSwitchPreviewRole}
        uiTheme={uiTheme}
        onChangeUiTheme={handleChangeUiTheme}
        onSignOut={() => signOut(auth)}
      />

      <main className="flex-1 min-w-0 h-full overflow-hidden print:h-auto print:overflow-visible">
        {activeTab === 'workbench' && (
          <Workbench
            contracts={contracts}
            templates={templates}
            ourParties={ourParties}
            schemes={schemes}
            referenceDocs={referenceDocs}
            selectedContractId={selectedContractId}
            viewMode={workbenchViewMode}
            onChangeViewMode={setWorkbenchViewMode}
            userProfile={userProfile}
            effectiveRole={effectiveRole}
            onSelectContract={setSelectedContractId}
            onAddContract={handleAddContract}
            onUpdateFinding={handleUpdateFinding}
            onAddManualFinding={handleAddManualFinding}
            onDeleteManualFinding={handleDeleteManualFinding}
            onPromoteManualFindingToCandidate={handlePromoteManualFindingToCandidate}
            onRecordRejectionToRules={handleRecordRejectionToRules}
            onSupplementMaterial={handleSupplementMaterial}
            onFinalSignOff={handleFinalSignOff}
            onGoToReport={(id) => {
              setSelectedContractId(id);
              setActiveTab('reports');
            }}
          />
        )}

        {activeTab === 'rules' && effectiveRole !== 'initiator' && (
          <RulesAndSkills
            rules={rules}
            candidates={candidates}
            skills={skills}
            templates={templates}
            referenceDocs={referenceDocs}
            ourParties={ourParties}
            rulePackages={rulePackages}
            schemes={schemes}
            knowledgeDocs={knowledgeDocs}
            effectiveRole={effectiveRole}
            onToggleRule={handleToggleRule}
            onAddRule={handleAddRule}
            onUpdateRule={handleUpdateRule}
            onBatchImportRules={handleBatchImportRules}
            onAcceptCandidate={handleAcceptCandidate}
            onDismissCandidate={handleDismissCandidate}
            onToggleSkill={handleToggleSkill}
            onAddTemplate={handleAddTemplate}
            onAddReferenceDoc={handleAddReferenceDoc}
            onSaveKnowledgeDoc={handleSaveKnowledgeDoc}
            onSaveOurParty={handleSaveOurParty}
            onSaveRulePackage={handleSaveRulePackage}
            onSaveScheme={handleSaveScheme}
          />
        )}

        {activeTab === 'reports' && (
          <ReportsAndEval
            contracts={contracts}
            selectedContractId={selectedContractId}
            userProfile={userProfile}
            effectiveRole={effectiveRole}
            onSelectContract={setSelectedContractId}
            onFinalSignOff={handleFinalSignOff}
            onBackToWorkbench={handleOpenWorkbench}
          />
        )}

        {activeTab === 'rbac' && (
          <RolePermissionsView
            currentUser={userProfile}
            effectiveRole={effectiveRole}
            usersList={usersList}
            auditLogs={auditLogs}
            onAssignUserRole={handleAssignUserRole}
            onSwitchPreviewRole={
              userProfile.role === 'admin' ? handleSwitchPreviewRole : undefined
            }
          />
        )}
      </main>
    </div>
  );
}

export default App;
