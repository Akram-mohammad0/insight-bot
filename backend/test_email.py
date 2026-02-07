import os
import smtplib
from email.message import EmailMessage
from dotenv import load_dotenv

# Load env directly
load_dotenv()

def test_email():
    print("🔍 DIAGNOSTIC: Testing Email Configuration...")
    
    smtp_host = os.getenv("SMTP_HOST", "smtp.gmail.com")
    smtp_port = int(os.getenv("SMTP_PORT", 465))
    smtp_user = os.getenv("SMTP_USER")
    smtp_password = os.getenv("SMTP_PASSWORD")
    
    print(f"   HOST: {smtp_host}")
    print(f"   PORT: {smtp_port}")
    print(f"   USER: {smtp_user}")
    print(f"   PASS: {'******' if smtp_password else 'NOT SET'}")

    if not smtp_user or not smtp_password:
        print("\n❌ FATAL: SMTP_USER or SMTP_PASSWORD is not set in .env")
        print("   Please open backend/.env and set these values.")
        return

    if smtp_user == "your_email@gmail.com":
        print("\n❌ FATAL: You have not changed the placeholder email in .env")
        print("   Please edit backend/.env and put your REAL email and App Password.")
        return

    msg = EmailMessage()
    msg["Subject"] = "Test Email from Meeting Bot"
    msg["From"] = smtp_user
    msg["To"] = smtp_user  # Send to self
    msg.set_content("If you are reading this, your email configuration is WORKING!")

    try:
        print(f"\n🔌 Connecting to {smtp_host}:{smtp_port}...")
        
        if smtp_port == 465:
            with smtplib.SMTP_SSL(smtp_host, smtp_port) as smtp:
                print("   Logged in (SSL)...")
                smtp.login(smtp_user, smtp_password)
                print("   Sending test message...")
                smtp.send_message(msg)
        else:
            with smtplib.SMTP(smtp_host, smtp_port) as smtp:
                print("   Starting TLS...")
                smtp.starttls()
                print("   Logged in (TLS)...")
                smtp.login(smtp_user, smtp_password)
                print("   Sending test message...")
                smtp.send_message(msg)

        print("\n✅ SUCCESS: Email sent successfully!")
        print(f"   Check the inbox for: {smtp_user}")
        
    except smtplib.SMTPAuthenticationError:
        print("\n❌ ERROR: Authentication Failed.")
        print("   1. Check if SMTP_USER is correct.")
        print("   2. Check if SMTP_PASSWORD is correct.")
        print("   3. If using Gmail, you MUST use an 'App Password', not your login password.")
        print("      Go to: https://myaccount.google.com/apppasswords")
    except Exception as e:
        print(f"\n❌ ERROR: {e}")

if __name__ == "__main__":
    test_email()
