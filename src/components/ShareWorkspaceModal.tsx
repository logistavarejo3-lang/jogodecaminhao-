import React, { useEffect, useMemo, useState } from 'react';
import { User } from 'firebase/auth';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Copy,
  GraduationCap,
  Link2,
  Loader2,
  LogOut,
  Mail,
  RefreshCw,
  Send,
  ShieldCheck,
  X,
} from 'lucide-react';
import { RouteConfig, TrailerOption, TripSummary } from '../game/types';
import {
  ClassroomCourse,
  ClassroomStudent,
  fetchClassroomCourses,
  fetchCourseStudents,
  fetchGmailProfile,
  postClassroomAnnouncement,
  postClassroomMaterial,
  sendGmailMessage,
} from '../services/workspaceApi';
import { GoogleSignInButton } from './GoogleSignInButton';

export type ShareTab = 'link' | 'classroom' | 'gmail';

interface ShareWorkspaceModalProps {
  isOpen: boolean;
  initialTab?: ShareTab;
  route: RouteConfig;
  trailer: TrailerOption;
  truckColor: string;
  tripSummary?: TripSummary | null;
  googleUser: User | null;
  accessToken: string | null;
  isLoggingIn: boolean;
  onGoogleLogin: () => Promise<void>;
  onGoogleLogout: () => Promise<void>;
  onClose: () => void;
}

type PendingConfirmation =
  | {
      kind: 'classroom';
      courseId: string;
      courseName: string;
      postType: 'announcement' | 'material';
      title: string;
      message: string;
      linkUrl: string;
    }
  | {
      kind: 'gmail';
      to: string;
      subject: string;
      body: string;
    };

export const ShareWorkspaceModal: React.FC<ShareWorkspaceModalProps> = ({
  isOpen,
  initialTab = 'link',
  route,
  trailer,
  truckColor,
  tripSummary,
  googleUser,
  accessToken,
  isLoggingIn,
  onGoogleLogin,
  onGoogleLogout,
  onClose,
}) => {
  const [activeTab, setActiveTab] = useState<ShareTab>(initialTab);
  const [includeChallengeParams, setIncludeChallengeParams] = useState(true);
  const [copied, setCopied] = useState(false);

  // Classroom state
  const [courses, setCourses] = useState<ClassroomCourse[]>([]);
  const [selectedCourseId, setSelectedCourseId] = useState<string>('');
  const [students, setStudents] = useState<ClassroomStudent[]>([]);
  const [loadingCourses, setLoadingCourses] = useState(false);
  const [classroomPostType, setClassroomPostType] = useState<'announcement' | 'material'>('announcement');
  const [materialTitle, setMaterialTitle] = useState('');
  const [classroomMessage, setClassroomMessage] = useState('');

  // Gmail state
  const [gmailAddress, setGmailAddress] = useState<string>('');
  const [emailTo, setEmailTo] = useState('');
  const [emailSubject, setEmailSubject] = useState('');
  const [emailBody, setEmailBody] = useState('');

  // Shared async feedback & confirmation modal
  const [pendingConfirm, setPendingConfirm] = useState<PendingConfirmation | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const gameLink = useMemo(() => {
    const baseUrl = `${window.location.origin}${window.location.pathname}`;
    if (!includeChallengeParams) return baseUrl;
    const params = new URLSearchParams({
      rota: route.id,
      carga: trailer.id,
      cor: truckColor,
    });
    return `${baseUrl}?${params.toString()}`;
  }, [includeChallengeParams, route.id, trailer.id, truckColor]);

  // Reset tab & default messages whenever opened
  useEffect(() => {
    if (!isOpen) return;
    setActiveTab(initialTab);
    setErrorMsg(null);
    setSuccessMsg(null);
    setPendingConfirm(null);
  }, [isOpen, initialTab]);

  useEffect(() => {
    if (!isOpen) return;
    const defaultTitle = `Rota Brasil: Caminhoneiro — Desafio ${route.code}`;
    const summaryText = tripSummary
      ? `Acabei de concluir a entrega na ${route.name} (${route.origin} → ${route.destination}) com ${tripSummary.cargoIntegrity}% de integridade da carga e lucro líquido de R$ ${tripSummary.netProfit.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}!`
      : `Convido você para dirigir na rodovia ${route.name} (${route.code}: ${route.origin} → ${route.destination}) com ${trailer.name} (${trailer.cargoLabel}) no simulador 3D Rota Brasil: Caminhoneiro.`;

    const fullMsg = `${summaryText}\n\nAcesse o jogo pelo link abaixo:\n${gameLink}`;

    setMaterialTitle(defaultTitle);
    setClassroomMessage(fullMsg);
    setEmailSubject(
      tripSummary
        ? `Meu resultado no Rota Brasil (${route.code}) + Link do Jogo`
        : `Link do jogo Rota Brasil: Caminhoneiro (${route.code})`
    );
    setEmailBody(fullMsg);
  }, [isOpen, route, trailer, tripSummary, gameLink]);

  const loadWorkspaceData = async (token: string) => {
    setLoadingCourses(true);
    setErrorMsg(null);
    try {
      const [loadedCourses, profile] = await Promise.all([
        fetchClassroomCourses(token),
        fetchGmailProfile(token).catch(() => null),
      ]);
      setCourses(loadedCourses);
      if (loadedCourses.length > 0 && !selectedCourseId) {
        setSelectedCourseId(loadedCourses[0].id);
      }
      if (profile?.emailAddress) {
        setGmailAddress(profile.emailAddress);
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'Erro ao carregar dados do Google Workspace.');
    } finally {
      setLoadingCourses(false);
    }
  };

  useEffect(() => {
    if (isOpen && accessToken) {
      loadWorkspaceData(accessToken);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, accessToken]);

  useEffect(() => {
    if (!isOpen || !accessToken || !selectedCourseId) {
      setStudents([]);
      return;
    }
    let cancelled = false;
    fetchCourseStudents(accessToken, selectedCourseId)
      .then((list) => {
        if (!cancelled) setStudents(list);
      })
      .catch(() => {
        if (!cancelled) setStudents([]);
      });
    return () => {
      cancelled = true;
    };
  }, [isOpen, accessToken, selectedCourseId]);

  if (!isOpen) return null;

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(gameLink);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2400);
    } catch {
      setErrorMsg('Não foi possível copiar automaticamente. Selecione e copie o link manualmente.');
    }
  };

  const handleRequestClassroomPublish = () => {
    setErrorMsg(null);
    setSuccessMsg(null);
    const course = courses.find((c) => c.id === selectedCourseId);
    if (!course) {
      setErrorMsg('Selecione uma turma do Google Classroom.');
      return;
    }
    if (!classroomMessage.trim()) {
      setErrorMsg('Escreva uma mensagem antes de publicar na turma.');
      return;
    }
    if (classroomPostType === 'material' && !materialTitle.trim()) {
      setErrorMsg('Informe o título do material de aula.');
      return;
    }
    setPendingConfirm({
      kind: 'classroom',
      courseId: course.id,
      courseName: course.name,
      postType: classroomPostType,
      title: materialTitle.trim(),
      message: classroomMessage.trim(),
      linkUrl: gameLink,
    });
  };

  const handleRequestGmailSend = () => {
    setErrorMsg(null);
    setSuccessMsg(null);
    const to = emailTo.trim();
    if (!to || !to.includes('@')) {
      setErrorMsg('Informe um endereço de e-mail válido para o destinatário.');
      return;
    }
    if (!emailSubject.trim()) {
      setErrorMsg('Informe o assunto do e-mail.');
      return;
    }
    if (!emailBody.trim()) {
      setErrorMsg('Escreva a mensagem do e-mail.');
      return;
    }
    setPendingConfirm({
      kind: 'gmail',
      to,
      subject: emailSubject.trim(),
      body: emailBody.trim(),
    });
  };

  const handleConfirmAction = async () => {
    if (!pendingConfirm || !accessToken) return;
    setSubmitting(true);
    setErrorMsg(null);
    setSuccessMsg(null);

    try {
      if (pendingConfirm.kind === 'classroom') {
        if (pendingConfirm.postType === 'announcement') {
          await postClassroomAnnouncement(
            accessToken,
            pendingConfirm.courseId,
            pendingConfirm.message,
            pendingConfirm.linkUrl,
            `Rota Brasil: Caminhoneiro (${route.code})`
          );
          setSuccessMsg(`Aviso publicado com sucesso na turma "${pendingConfirm.courseName}".`);
        } else {
          await postClassroomMaterial(
            accessToken,
            pendingConfirm.courseId,
            pendingConfirm.title,
            pendingConfirm.message,
            pendingConfirm.linkUrl,
            `Rota Brasil: Caminhoneiro (${route.code})`
          );
          setSuccessMsg(`Material publicado com sucesso na turma "${pendingConfirm.courseName}".`);
        }
      } else {
        await sendGmailMessage(
          accessToken,
          pendingConfirm.to,
          pendingConfirm.subject,
          pendingConfirm.body
        );
        setSuccessMsg(`E-mail enviado com sucesso para ${pendingConfirm.to}.`);
      }
      setPendingConfirm(null);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Erro ao concluir a operação no Google Workspace.');
      setPendingConfirm(null);
    } finally {
      setSubmitting(false);
    }
  };

  const handleSignInClick = async () => {
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      await onGoogleLogin();
    } catch (err: any) {
      setErrorMsg(
        err?.message || 'Não foi possível concluir o login com o Google. Tente novamente.'
      );
    }
  };

  const renderAuthGate = (serviceName: string) => (
    <div className="rounded-xl border border-slate-800 bg-[#0B0F14] p-6 text-center">
      <ShieldCheck className="mx-auto h-9 w-9 text-amber-400" />
      <h3 className="font-display mt-3 text-base font-bold text-white">
        Conectar Conta Google para {serviceName}
      </h3>
      <p className="mx-auto mt-1.5 max-w-md text-xs leading-relaxed text-slate-400">
        Entre com sua conta Google para listar suas turmas do Google Classroom e enviar o link do jogo diretamente pelo Gmail com sua permissão.
      </p>
      <div className="mt-5 flex justify-center">
        <GoogleSignInButton
          onClick={handleSignInClick}
          disabled={isLoggingIn}
          label={isLoggingIn ? 'Conectando...' : 'Sign in with Google'}
        />
      </div>
    </div>
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
      <div className="relative flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-xl border border-slate-700/90 bg-[#11161E] shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-800 px-6 py-4">
          <div>
            <h2 className="font-display text-lg font-bold text-white">
              Link do Jogo · Google Classroom & Gmail
            </h2>
            <p className="text-xs text-slate-400">
              Gere o link direto da partida e compartilhe com sua turma ou por e-mail.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-700 bg-slate-900 p-2 text-slate-300 transition-colors hover:bg-slate-800 hover:text-white"
            aria-label="Fechar janela"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="flex gap-2 border-b border-slate-800 bg-[#0B0F14]/60 px-6 py-2.5">
          <button
            type="button"
            onClick={() => {
              setActiveTab('link');
              setErrorMsg(null);
              setSuccessMsg(null);
            }}
            className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors ${
              activeTab === 'link'
                ? 'bg-amber-500 text-slate-950'
                : 'text-slate-300 hover:bg-slate-800 hover:text-white'
            }`}
          >
            <Link2 className="h-3.5 w-3.5" />
            Link do Jogo
          </button>
          <button
            type="button"
            onClick={() => {
              setActiveTab('classroom');
              setErrorMsg(null);
              setSuccessMsg(null);
            }}
            className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors ${
              activeTab === 'classroom'
                ? 'bg-emerald-500 text-slate-950'
                : 'text-slate-300 hover:bg-slate-800 hover:text-white'
            }`}
          >
            <GraduationCap className="h-3.5 w-3.5" />
            Google Classroom
          </button>
          <button
            type="button"
            onClick={() => {
              setActiveTab('gmail');
              setErrorMsg(null);
              setSuccessMsg(null);
            }}
            className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors ${
              activeTab === 'gmail'
                ? 'bg-sky-500 text-slate-950'
                : 'text-slate-300 hover:bg-slate-800 hover:text-white'
            }`}
          >
            <Mail className="h-3.5 w-3.5" />
            Gmail
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-4">
          {errorMsg && (
            <div className="flex items-start gap-2.5 rounded-lg border border-rose-500/40 bg-rose-950/40 px-3.5 py-2.5 text-xs text-rose-200">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
              <span>{errorMsg}</span>
            </div>
          )}

          {successMsg && (
            <div className="flex items-start gap-2.5 rounded-lg border border-emerald-500/40 bg-emerald-950/40 px-3.5 py-2.5 text-xs text-emerald-200">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
              <span>{successMsg}</span>
            </div>
          )}

          {/* TAB 1: GAME LINK */}
          {activeTab === 'link' && (
            <div className="space-y-4">
              <div className="rounded-xl border border-slate-800 bg-[#0B0F14] p-4">
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <p className="text-xs font-semibold text-white">Link Direto do Jogo</p>
                    <p className="mt-0.5 text-[11px] text-slate-400">
                      Quem abrir este link entra direto no simulador Rota Brasil.
                    </p>
                  </div>
                  <label className="flex cursor-pointer items-center gap-2 text-xs text-slate-300">
                    <input
                      type="checkbox"
                      checked={includeChallengeParams}
                      onChange={(e) => setIncludeChallengeParams(e.target.checked)}
                      className="h-4 w-4 rounded border-slate-600 bg-slate-900 accent-amber-500"
                    />
                    Incluir rota & carga atual
                  </label>
                </div>

                <div className="mt-3 flex items-center gap-2">
                  <input
                    type="text"
                    readOnly
                    value={gameLink}
                    onFocus={(e) => e.currentTarget.select()}
                    className="font-mono-tabular flex-1 rounded-lg border border-slate-700 bg-[#11161E] px-3 py-2 text-xs text-amber-300 outline-none focus:border-amber-500"
                  />
                  <button
                    type="button"
                    onClick={handleCopyLink}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500 px-4 py-2 text-xs font-bold text-slate-950 transition-colors hover:bg-amber-400"
                  >
                    {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                    {copied ? 'Copiado!' : 'Copiar Link'}
                  </button>
                </div>
              </div>

              <div className="rounded-xl border border-slate-800 bg-[#0B0F14] p-4">
                <p className="text-xs font-semibold text-slate-200">
                  Configuração vinculada ao link
                </p>
                <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-3 text-xs">
                  <div className="rounded-lg border border-slate-800 bg-[#11161E] p-2.5">
                    <span className="text-[11px] text-slate-400">Rodovia</span>
                    <p className="mt-0.5 font-semibold text-white">
                      {includeChallengeParams ? `${route.code} · ${route.origin}` : 'Seleção padrão'}
                    </p>
                  </div>
                  <div className="rounded-lg border border-slate-800 bg-[#11161E] p-2.5">
                    <span className="text-[11px] text-slate-400">Semirreboque</span>
                    <p className="mt-0.5 font-semibold text-white">
                      {includeChallengeParams ? trailer.name : 'Seleção padrão'}
                    </p>
                  </div>
                  <div className="rounded-lg border border-slate-800 bg-[#11161E] p-2.5">
                    <span className="text-[11px] text-slate-400">Cor da Cabine</span>
                    <div className="mt-0.5 flex items-center gap-2 font-semibold text-white">
                      {includeChallengeParams ? (
                        <>
                          <span
                            className="inline-block h-3 w-3 rounded-full border border-white/30"
                            style={{ backgroundColor: truckColor }}
                          />
                          <span>{truckColor}</span>
                        </>
                      ) : (
                        <span>Padrão</span>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => setActiveTab('classroom')}
                  className="flex items-center justify-center gap-2 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-4 py-2.5 text-xs font-semibold text-emerald-300 transition-colors hover:bg-emerald-500/20"
                >
                  <GraduationCap className="h-4 w-4" />
                  Postar Link no Google Classroom
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('gmail')}
                  className="flex items-center justify-center gap-2 rounded-lg border border-sky-500/40 bg-sky-500/10 px-4 py-2.5 text-xs font-semibold text-sky-300 transition-colors hover:bg-sky-500/20"
                >
                  <Mail className="h-4 w-4" />
                  Enviar Link via Gmail
                </button>
              </div>
            </div>
          )}

          {/* TAB 2: GOOGLE CLASSROOM */}
          {activeTab === 'classroom' && (
            <>
              {!accessToken ? (
                renderAuthGate('Google Classroom')
              ) : (
                <div className="space-y-4">
                  <div className="flex items-center justify-between rounded-lg border border-slate-800 bg-[#0B0F14] px-3.5 py-2 text-xs">
                    <span className="text-slate-300">
                      Conectado como{' '}
                      <strong className="text-white">
                        {googleUser?.email || gmailAddress || 'Conta Google'}
                      </strong>
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => loadWorkspaceData(accessToken)}
                        disabled={loadingCourses}
                        className="inline-flex items-center gap-1 rounded border border-slate-700 px-2 py-1 text-[11px] text-slate-300 hover:bg-slate-800"
                      >
                        <RefreshCw className={`h-3 w-3 ${loadingCourses ? 'animate-spin' : ''}`} />
                        Atualizar
                      </button>
                      <button
                        type="button"
                        onClick={onGoogleLogout}
                        className="inline-flex items-center gap-1 rounded border border-slate-700 px-2 py-1 text-[11px] text-rose-300 hover:bg-slate-800"
                      >
                        <LogOut className="h-3 w-3" />
                        Sair
                      </button>
                    </div>
                  </div>

                  {loadingCourses ? (
                    <div className="flex items-center justify-center gap-2 py-8 text-xs text-slate-400">
                      <Loader2 className="h-4 w-4 animate-spin text-emerald-400" />
                      Carregando turmas do Google Classroom...
                    </div>
                  ) : courses.length === 0 ? (
                    <div className="rounded-xl border border-slate-800 bg-[#0B0F14] p-5 text-center text-xs text-slate-400">
                      Nenhuma turma ativa encontrada nesta conta do Google Classroom.
                    </div>
                  ) : (
                    <div className="space-y-3">
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <div>
                          <label className="block text-xs font-medium text-slate-300">
                            Turma do Classroom
                          </label>
                          <select
                            value={selectedCourseId}
                            onChange={(e) => setSelectedCourseId(e.target.value)}
                            className="mt-1.5 w-full rounded-lg border border-slate-700 bg-[#0B0F14] px-3 py-2 text-xs text-white outline-none focus:border-emerald-500"
                          >
                            {courses.map((c) => (
                              <option key={c.id} value={c.id}>
                                {c.name}
                                {c.section ? ` — ${c.section}` : ''}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div>
                          <label className="block text-xs font-medium text-slate-300">
                            Tipo de Publicação
                          </label>
                          <select
                            value={classroomPostType}
                            onChange={(e) =>
                              setClassroomPostType(e.target.value as 'announcement' | 'material')
                            }
                            className="mt-1.5 w-full rounded-lg border border-slate-700 bg-[#0B0F14] px-3 py-2 text-xs text-white outline-none focus:border-emerald-500"
                          >
                            <option value="announcement">Aviso no Mural (Announcement)</option>
                            <option value="material">Material de Aula (CourseWorkMaterial)</option>
                          </select>
                        </div>
                      </div>

                      {classroomPostType === 'material' && (
                        <div>
                          <label className="block text-xs font-medium text-slate-300">
                            Título do Material
                          </label>
                          <input
                            type="text"
                            value={materialTitle}
                            onChange={(e) => setMaterialTitle(e.target.value)}
                            className="mt-1.5 w-full rounded-lg border border-slate-700 bg-[#0B0F14] px-3 py-2 text-xs text-white outline-none focus:border-emerald-500"
                          />
                        </div>
                      )}

                      <div>
                        <label className="block text-xs font-medium text-slate-300">
                          Texto da Publicação
                        </label>
                        <textarea
                          rows={4}
                          value={classroomMessage}
                          onChange={(e) => setClassroomMessage(e.target.value)}
                          className="mt-1.5 w-full rounded-lg border border-slate-700 bg-[#0B0F14] px-3 py-2 text-xs text-white outline-none focus:border-emerald-500"
                        />
                      </div>

                      <div className="rounded-lg border border-slate-800 bg-[#0B0F14] px-3 py-2 text-[11px] text-slate-400">
                        <span className="font-semibold text-emerald-400">Anexo vinculado:</span>{' '}
                        <span className="font-mono-tabular break-all text-slate-300">{gameLink}</span>
                      </div>

                      <div className="flex justify-end pt-1">
                        <button
                          type="button"
                          onClick={handleRequestClassroomPublish}
                          className="inline-flex items-center gap-2 rounded-lg bg-emerald-500 px-5 py-2.5 text-xs font-bold text-slate-950 transition-colors hover:bg-emerald-400"
                        >
                          <GraduationCap className="h-4 w-4" />
                          Publicar no Classroom
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </>
          )}

          {/* TAB 3: GMAIL */}
          {activeTab === 'gmail' && (
            <>
              {!accessToken ? (
                renderAuthGate('Gmail')
              ) : (
                <div className="space-y-3.5">
                  <div className="flex items-center justify-between rounded-lg border border-slate-800 bg-[#0B0F14] px-3.5 py-2 text-xs">
                    <span className="text-slate-300">
                      Remetente:{' '}
                      <strong className="text-white">
                        {gmailAddress || googleUser?.email || 'Conta Google'}
                      </strong>
                    </span>
                    <button
                      type="button"
                      onClick={onGoogleLogout}
                      className="inline-flex items-center gap-1 rounded border border-slate-700 px-2 py-1 text-[11px] text-rose-300 hover:bg-slate-800"
                    >
                      <LogOut className="h-3 w-3" />
                      Sair
                    </button>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-300">
                      Para (E-mail do destinatário)
                    </label>
                    <input
                      type="email"
                      placeholder="exemplo@escola.edu.br"
                      value={emailTo}
                      onChange={(e) => setEmailTo(e.target.value)}
                      className="mt-1.5 w-full rounded-lg border border-slate-700 bg-[#0B0F14] px-3 py-2 text-xs text-white outline-none focus:border-sky-500"
                    />
                    {students.length > 0 && (
                      <div className="mt-2">
                        <span className="block text-[11px] text-slate-400">
                          Sugestões da turma selecionada no Classroom:
                        </span>
                        <div className="mt-1 flex flex-wrap gap-1.5">
                          {students
                            .filter((s) => s.profile?.emailAddress)
                            .slice(0, 6)
                            .map((s) => (
                              <button
                                key={s.userId}
                                type="button"
                                onClick={() => setEmailTo(s.profile!.emailAddress!)}
                                className="rounded-md border border-slate-700 bg-slate-900 px-2 py-1 text-[11px] text-slate-300 hover:border-sky-500 hover:text-white"
                              >
                                {s.profile?.name?.fullName || s.profile?.emailAddress}
                              </button>
                            ))}
                        </div>
                      </div>
                    )}
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-300">Assunto</label>
                    <input
                      type="text"
                      value={emailSubject}
                      onChange={(e) => setEmailSubject(e.target.value)}
                      className="mt-1.5 w-full rounded-lg border border-slate-700 bg-[#0B0F14] px-3 py-2 text-xs text-white outline-none focus:border-sky-500"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-300">Mensagem</label>
                    <textarea
                      rows={5}
                      value={emailBody}
                      onChange={(e) => setEmailBody(e.target.value)}
                      className="mt-1.5 w-full rounded-lg border border-slate-700 bg-[#0B0F14] px-3 py-2 text-xs text-white outline-none focus:border-sky-500"
                    />
                  </div>

                  <div className="flex justify-end pt-1">
                    <button
                      type="button"
                      onClick={handleRequestGmailSend}
                      className="inline-flex items-center gap-2 rounded-lg bg-sky-500 px-5 py-2.5 text-xs font-bold text-slate-950 transition-colors hover:bg-sky-400"
                    >
                      <Send className="h-4 w-4" />
                      Enviar E-mail pelo Gmail
                    </button>
                  </div>
                </div>
              )}
            </>
          )}
        </div>

        {/* Mandatory Explicit Confirmation Dialog Overlay */}
        {pendingConfirm && (
          <div className="absolute inset-0 z-10 flex items-center justify-center bg-black/85 p-5">
            <div className="w-full max-w-md rounded-xl border border-amber-500/40 bg-[#151C26] p-5 shadow-2xl">
              <h3 className="font-display text-base font-bold text-white">
                {pendingConfirm.kind === 'classroom'
                  ? 'Confirmar Publicação no Google Classroom'
                  : 'Confirmar Envio de E-mail via Gmail'}
              </h3>
              <p className="mt-1.5 text-xs text-slate-300">
                {pendingConfirm.kind === 'classroom'
                  ? `Deseja publicar este ${
                      pendingConfirm.postType === 'announcement' ? 'aviso no mural' : 'material'
                    } na turma "${pendingConfirm.courseName}" com o link do jogo anexado?`
                  : `Deseja enviar este e-mail pela sua conta Gmail para ${pendingConfirm.to}?`}
              </p>

              <div className="mt-3 space-y-1.5 rounded-lg border border-slate-700 bg-[#0B0F14] p-3 text-xs">
                {pendingConfirm.kind === 'classroom' ? (
                  <>
                    <p className="text-slate-400">
                      Turma: <strong className="text-white">{pendingConfirm.courseName}</strong>
                    </p>
                    {pendingConfirm.postType === 'material' && (
                      <p className="text-slate-400">
                        Título: <strong className="text-white">{pendingConfirm.title}</strong>
                      </p>
                    )}
                    <p className="text-slate-400">
                      Link: <span className="font-mono-tabular text-amber-300">{pendingConfirm.linkUrl}</span>
                    </p>
                    <p className="mt-1 whitespace-pre-wrap border-t border-slate-800 pt-1.5 text-[11px] text-slate-300">
                      {pendingConfirm.message}
                    </p>
                  </>
                ) : (
                  <>
                    <p className="text-slate-400">
                      Para: <strong className="text-white">{pendingConfirm.to}</strong>
                    </p>
                    <p className="text-slate-400">
                      Assunto: <strong className="text-white">{pendingConfirm.subject}</strong>
                    </p>
                    <p className="mt-1 whitespace-pre-wrap border-t border-slate-800 pt-1.5 text-[11px] text-slate-300">
                      {pendingConfirm.body}
                    </p>
                  </>
                )}
              </div>

              <div className="mt-4 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => setPendingConfirm(null)}
                  className="rounded-lg border border-slate-600 bg-slate-800 px-4 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-700 disabled:opacity-50"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={handleConfirmAction}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-amber-400 disabled:opacity-50"
                >
                  {submitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  {pendingConfirm.kind === 'classroom' ? 'Confirmar Publicação' : 'Confirmar Envio'}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
