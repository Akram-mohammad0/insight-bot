import smtplib
import os
from email.message import EmailMessage
from dotenv import load_dotenv

load_dotenv()

def get_smtp_config():
    config = {
        "host": os.getenv("SMTP_HOST", "smtp.gmail.com"),
        "port": int(os.getenv("SMTP_PORT", 587)),
        "user": os.getenv("SMTP_USER"),
        "pass": os.getenv("SMTP_PASSWORD"),
    }
    return config


def _send_email_common(msg, to_description):
    """
    Internal helper to handle the actual SMTP connection logic.
    Supports both Port 465 (SSL) and Port 587 (TLS).
    """
    cfg = get_smtp_config()
    if not cfg["user"] or not cfg["pass"]:
        print("❌ SMTP Error: Credentials missing in .env")
        return False

    server = None
    try:
        # 1. Initialize Connection based on Port
        if cfg["port"] == 465:
            server = smtplib.SMTP_SSL(cfg["host"], cfg["port"], timeout=15)
        else:
            server = smtplib.SMTP(cfg["host"], cfg["port"], timeout=15)
            server.ehlo()
            server.starttls()
            server.ehlo()

        # 2. Login & Send
        server.login(cfg["user"], cfg["pass"])
        server.send_message(msg)
        print(f"✅ Success: Email sent to {to_description}")
        return True

    except smtplib.SMTPAuthenticationError:
        print("❌ SMTP Error: Authentication failed. Use a 'Gmail App Password', not your main password.")
    except Exception as e:
        print(f"❌ SMTP Error during delivery to {to_description}: {e}")
    finally:
        if server:
            try:
                server.quit()
            except:
                pass
    return False


def send_reset_email(to_email, reset_link):
    """
    Sends password reset email.
    """
    cfg = get_smtp_config()
    msg = EmailMessage()
    msg["Subject"] = "MeetInsight: Reset your password"
    msg["From"] = cfg["user"]
    msg["To"] = to_email

    msg.set_content(f"""
Hello,

You requested a password reset for your MeetInsight account.
Click the link below to reset your password:

{reset_link}

This link expires in 30 minutes. If you did not request this, please ignore this email.

Best regards,
MeetInsight Team
""")
    return _send_email_common(msg, to_email)


def send_contact_email(name, from_email, message):
    """
    Sends contact form submission to the support email (SMTP_USER).
    """
    cfg = get_smtp_config()
    msg = EmailMessage()
    msg["Subject"] = f"New Contact Message: {name}"
    msg["From"] = cfg["user"]
    msg["To"] = cfg["user"]
    msg["Reply-To"] = from_email

    msg.set_content(f"""
New Contact Form Submission:

Name: {name}
Email: {from_email}

Message:
{message}
""")
    return _send_email_common(msg, f"Moderator ({cfg['user']})")
