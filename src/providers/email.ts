export interface OutboundEmail {
  to: string;
  subject: string;
  text: string;
}

export interface EmailProvider {
  readonly name: string;
  send(message: OutboundEmail): Promise<{ id: string }>;
}

export class LogEmailProvider implements EmailProvider {
  readonly name = "log";
  readonly sent: OutboundEmail[] = [];

  async send(message: OutboundEmail): Promise<{ id: string }> {
    this.sent.push(message);
    console.log(JSON.stringify({ event: "email.demo", to: message.to, subject: message.subject }));
    return { id: crypto.randomUUID() };
  }
}

export class ResendEmailProvider implements EmailProvider {
  readonly name = "resend";

  constructor(
    private readonly apiKey: string,
    private readonly from: string,
  ) {}

  async send(message: OutboundEmail): Promise<{ id: string }> {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${this.apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: this.from,
        to: [message.to],
        subject: message.subject,
        text: message.text,
      }),
    });
    if (!response.ok) {
      throw new Error(`Resend rejected the message (${response.status}).`);
    }
    const payload = (await response.json()) as { id?: string };
    return { id: payload.id ?? crypto.randomUUID() };
  }
}

export interface CloudflareEmailBinding {
  send(message: {
    to: string;
    from: string;
    subject: string;
    text: string;
  }): Promise<{ messageId?: string }>;
}

export class CloudflareEmailProvider implements EmailProvider {
  readonly name = "cloudflare-email";

  constructor(
    private readonly email: CloudflareEmailBinding,
    private readonly from: string,
  ) {}

  async send(message: OutboundEmail): Promise<{ id: string }> {
    const result = await this.email.send({
      to: message.to,
      from: this.from,
      subject: message.subject,
      text: message.text,
    });
    return { id: result.messageId ?? crypto.randomUUID() };
  }
}

export function createEmailProvider(options: {
  demoMode: boolean;
  resendApiKey?: string;
  cloudflareEmail?: CloudflareEmailBinding;
  from: string;
}): EmailProvider {
  if (options.demoMode) return new LogEmailProvider();
  if (options.resendApiKey) return new ResendEmailProvider(options.resendApiKey, options.from);
  if (options.cloudflareEmail) return new CloudflareEmailProvider(options.cloudflareEmail, options.from);
  return new LogEmailProvider();
}
