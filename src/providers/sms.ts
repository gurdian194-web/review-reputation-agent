export interface OutboundSms {
  to: string;
  text: string;
}

export interface SmsProvider {
  readonly name: string;
  send(message: OutboundSms): Promise<{ id: string }>;
}

export class LogSmsProvider implements SmsProvider {
  readonly name = "log";
  readonly sent: OutboundSms[] = [];

  async send(message: OutboundSms): Promise<{ id: string }> {
    this.sent.push(message);
    console.log(JSON.stringify({ event: "sms.demo", to: message.to }));
    return { id: crypto.randomUUID() };
  }
}

export class TwilioSmsProvider implements SmsProvider {
  readonly name = "twilio";

  constructor(
    private readonly accountSid: string,
    private readonly authToken: string,
    private readonly from: string,
  ) {}

  async send(message: OutboundSms): Promise<{ id: string }> {
    const body = new URLSearchParams({
      To: message.to,
      From: this.from,
      Body: message.text,
    });
    const response = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${this.accountSid}/Messages.json`, {
      method: "POST",
      headers: {
        Authorization: `Basic ${btoa(`${this.accountSid}:${this.authToken}`)}`,
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body,
    });
    if (!response.ok) {
      throw new Error(`Twilio rejected the message (${response.status}).`);
    }
    const payload = (await response.json()) as { sid?: string };
    return { id: payload.sid ?? crypto.randomUUID() };
  }
}

export function createSmsProvider(options: {
  demoMode: boolean;
  accountSid?: string;
  authToken?: string;
  from?: string;
}): SmsProvider {
  if (options.demoMode) return new LogSmsProvider();
  if (options.accountSid && options.authToken && options.from) {
    return new TwilioSmsProvider(options.accountSid, options.authToken, options.from);
  }
  return new LogSmsProvider();
}
