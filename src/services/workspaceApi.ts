export interface ClassroomCourse {
  id: string;
  name: string;
  section?: string;
  room?: string;
  courseState?: string;
  alternateLink?: string;
}

export interface ClassroomStudent {
  userId: string;
  profile?: {
    name?: {
      fullName?: string;
    };
    emailAddress?: string;
  };
}

export interface GmailProfile {
  emailAddress: string;
  messagesTotal?: number;
}

async function parseGoogleResponse<T>(res: Response, fallbackError: string): Promise<T> {
  const text = await res.text();
  let json: any = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    // non-JSON response
  }
  if (!res.ok) {
    const message = json?.error?.message || fallbackError;
    const err = new Error(message) as Error & { status?: number };
    err.status = res.status;
    throw err;
  }
  return json as T;
}

export async function fetchClassroomCourses(accessToken: string): Promise<ClassroomCourse[]> {
  const res = await fetch(
    'https://classroom.googleapis.com/v1/courses?courseStates=ACTIVE&pageSize=30',
    {
      headers: { Authorization: `Bearer ${accessToken}` },
    }
  );
  const data = await parseGoogleResponse<{ courses?: ClassroomCourse[] }>(
    res,
    'Falha ao carregar turmas do Google Classroom.'
  );
  return data.courses || [];
}

export async function fetchCourseStudents(
  accessToken: string,
  courseId: string
): Promise<ClassroomStudent[]> {
  const res = await fetch(
    `https://classroom.googleapis.com/v1/courses/${encodeURIComponent(courseId)}/students?pageSize=50`,
    {
      headers: { Authorization: `Bearer ${accessToken}` },
    }
  );
  const data = await parseGoogleResponse<{ students?: ClassroomStudent[] }>(
    res,
    'Não foi possível carregar os alunos desta turma.'
  );
  return data.students || [];
}

export async function postClassroomAnnouncement(
  accessToken: string,
  courseId: string,
  text: string,
  linkUrl: string,
  linkTitle: string
): Promise<{ id: string; alternateLink?: string }> {
  const res = await fetch(
    `https://classroom.googleapis.com/v1/courses/${encodeURIComponent(courseId)}/announcements`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        text,
        state: 'PUBLISHED',
        materials: [
          {
            link: {
              url: linkUrl,
              title: linkTitle,
            },
          },
        ],
      }),
    }
  );
  return parseGoogleResponse<{ id: string; alternateLink?: string }>(
    res,
    'Falha ao publicar aviso no Google Classroom.'
  );
}

export async function postClassroomMaterial(
  accessToken: string,
  courseId: string,
  title: string,
  description: string,
  linkUrl: string,
  linkTitle: string
): Promise<{ id: string; alternateLink?: string }> {
  const res = await fetch(
    `https://classroom.googleapis.com/v1/courses/${encodeURIComponent(courseId)}/courseWorkMaterials`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        title,
        description,
        state: 'PUBLISHED',
        materials: [
          {
            link: {
              url: linkUrl,
              title: linkTitle,
            },
          },
        ],
      }),
    }
  );
  return parseGoogleResponse<{ id: string; alternateLink?: string }>(
    res,
    'Falha ao criar material no Google Classroom.'
  );
}

export async function fetchGmailProfile(accessToken: string): Promise<GmailProfile> {
  const res = await fetch('https://gmail.googleapis.com/gmail/v1/users/me/profile', {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  return parseGoogleResponse<GmailProfile>(res, 'Falha ao obter perfil do Gmail.');
}

function encodeBase64UrlUtf8(input: string): string {
  const bytes = new TextEncoder().encode(input);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function encodeMimeSubjectUtf8(subject: string): string {
  const bytes = new TextEncoder().encode(subject);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return `=?UTF-8?B?${btoa(binary)}?=`;
}

export async function sendGmailMessage(
  accessToken: string,
  to: string,
  subject: string,
  bodyText: string
): Promise<{ id: string; threadId?: string }> {
  const mimeLines = [
    `To: ${to.trim()}`,
    `Subject: ${encodeMimeSubjectUtf8(subject.trim())}`,
    'MIME-Version: 1.0',
    'Content-Type: text/plain; charset="UTF-8"',
    'Content-Transfer-Encoding: 8bit',
    '',
    bodyText,
  ];
  const raw = encodeBase64UrlUtf8(mimeLines.join('\r\n'));

  const res = await fetch('https://gmail.googleapis.com/gmail/v1/users/me/messages/send', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ raw }),
  });

  return parseGoogleResponse<{ id: string; threadId?: string }>(
    res,
    'Falha ao enviar e-mail pelo Gmail.'
  );
}
