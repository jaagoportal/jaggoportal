from django.core.management.base import BaseCommand, CommandError
from django.core.mail import send_mail
from django.core.validators import validate_email


class Command(BaseCommand):
    help = "Send a Brevo test to an explicitly selected recipient."

    def add_arguments(self, parser):
        parser.add_argument("recipient")

    def handle(self, *args, **options):
        recipient = options["recipient"]
        validate_email(recipient)
        if send_mail("Jaago Portal email test", "Test message from Jaago Portal.",
                     None, [recipient], fail_silently=False) != 1:
            raise CommandError("Email was not accepted.")
        self.stdout.write("Brevo accepted the test message.")
