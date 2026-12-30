from django.db import migrations


def seed_signup_options(apps, schema_editor):
    database = schema_editor.connection.alias
    course = apps.get_model("courses", "Course")
    subject = apps.get_model("courses", "Subject")

    for name in ("Primary School", "Middle School", "High School"):
        course.objects.using(database).get_or_create(name=name)

    for name in ("Mathematics", "Science", "English", "Social Studies", "Hindi"):
        subject.objects.using(database).get_or_create(name=name)


class Migration(migrations.Migration):
    dependencies = [("courses", "0002_alter_subject_name")]

    operations = [
        migrations.RunPython(seed_signup_options, migrations.RunPython.noop),
    ]
