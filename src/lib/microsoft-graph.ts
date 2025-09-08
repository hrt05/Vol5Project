import { Client } from '@microsoft/microsoft-graph-client';

// Microsoft Graph APIクライアントを作成
export function createMicrosoftGraphClient(accessToken: string) {
  return Client.init({
    authProvider: (done) => {
      done(null, accessToken);
    },
  });
}

// Outlook メール取得
export interface OutlookEmail {
  id: string;
  subject: string;
  sender: {
    emailAddress: {
      name: string;
      address: string;
    };
  };
  receivedDateTime: string;
  bodyPreview: string;
  isRead: boolean;
  importance: string;
  hasAttachments: boolean;
}

export async function getOutlookEmails(accessToken: string, maxResults: number = 50): Promise<OutlookEmail[]> {
  try {
    const client = createMicrosoftGraphClient(accessToken);
    
    const messages = await client
      .api('/me/messages')
      .select('id,subject,sender,receivedDateTime,bodyPreview,isRead,importance,hasAttachments')
      .orderby('receivedDateTime desc')
      .top(maxResults)
      .get();

    return messages.value || [];
  } catch (error) {
    console.error('Error fetching Outlook emails:', error);
    throw error;
  }
}

// Outlook カレンダーイベント取得
export interface OutlookEvent {
  id: string;
  subject: string;
  start: {
    dateTime: string;
    timeZone: string;
  };
  end: {
    dateTime: string;
    timeZone: string;
  };
  location?: {
    displayName: string;
  };
  body: {
    content: string;
    contentType: string;
  };
  isAllDay: boolean;
  importance: string;
  organizer: {
    emailAddress: {
      name: string;
      address: string;
    };
  };
}

export async function getOutlookEvents(accessToken: string, startDate?: Date, endDate?: Date): Promise<OutlookEvent[]> {
  try {
    const client = createMicrosoftGraphClient(accessToken);
    
    let query = client
      .api('/me/events')
      .select('id,subject,start,end,location,body,isAllDay,importance,organizer')
      .orderby('start/dateTime asc');

    // 日付範囲フィルター
    if (startDate && endDate) {
      const startDateStr = startDate.toISOString();
      const endDateStr = endDate.toISOString();
      query = query.filter(`start/dateTime ge '${startDateStr}' and end/dateTime le '${endDateStr}'`);
    }

    const events = await query.get();
    return events.value || [];
  } catch (error) {
    console.error('Error fetching Outlook events:', error);
    throw error;
  }
}

// Outlook カレンダーイベント作成
export interface CreateOutlookEventRequest {
  subject: string;
  body?: {
    contentType: 'text' | 'html';
    content: string;
  };
  start: {
    dateTime: string;
    timeZone: string;
  };
  end: {
    dateTime: string;
    timeZone: string;
  };
  location?: {
    displayName: string;
  };
  isAllDay?: boolean;
}

export async function createOutlookEvent(accessToken: string, eventData: CreateOutlookEventRequest): Promise<OutlookEvent> {
  try {
    const client = createMicrosoftGraphClient(accessToken);
    
    const event = await client
      .api('/me/events')
      .post(eventData);

    return event;
  } catch (error) {
    console.error('Error creating Outlook event:', error);
    throw error;
  }
}

// ユーザープロフィール取得
export interface MicrosoftUserProfile {
  id: string;
  displayName: string;
  mail: string;
  userPrincipalName: string;
  officeLocation?: string;
  mobilePhone?: string;
  businessPhones: string[];
}

export async function getMicrosoftUserProfile(accessToken: string): Promise<MicrosoftUserProfile> {
  try {
    const client = createMicrosoftGraphClient(accessToken);
    
    const profile = await client
      .api('/me')
      .select('id,displayName,mail,userPrincipalName,officeLocation,mobilePhone,businessPhones')
      .get();

    return profile;
  } catch (error) {
    console.error('Error fetching Microsoft user profile:', error);
    throw error;
  }
}

// メール送信
export interface SendEmailRequest {
  subject: string;
  body: {
    contentType: 'text' | 'html';
    content: string;
  };
  toRecipients: Array<{
    emailAddress: {
      address: string;
      name?: string;
    };
  }>;
  ccRecipients?: Array<{
    emailAddress: {
      address: string;
      name?: string;
    };
  }>;
}

export async function sendOutlookEmail(accessToken: string, emailData: SendEmailRequest): Promise<void> {
  try {
    const client = createMicrosoftGraphClient(accessToken);
    
    const sendMail = {
      message: emailData,
      saveToSentItems: true
    };

    await client
      .api('/me/sendMail')
      .post(sendMail);
  } catch (error) {
    console.error('Error sending Outlook email:', error);
    throw error;
  }
}