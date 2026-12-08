"""
Content checks for Admin 2 assignment attachments (JAAGO-014).

The serializer already limits size and filename extension. These helpers also
confirm that the bytes have the format signature the extension claims, so an
HTML/script/executable body cannot be stored and emailed under a document or
image name. This is a format check only: it is not malware scanning and does
not make an uploaded file safe. The allowed extensions are unchanged and no
format or size limit is added here.
"""
import zipfile

from PIL import Image, UnidentifiedImageError

_PNG = b"\x89PNG\r\n\x1a\n"
_JPEG = b"\xff\xd8\xff"
_OLE2 = b"\xd0\xcf\x11\xe0\xa1\xb1\x1a\xe1"
_UTF_BOMS = (b"\xef\xbb\xbf", b"\xff\xfe", b"\xfe\xff")

_HEAD_BYTES = 8192
_OOXML_ROOT = {".docx": "word/", ".xlsx": "xl/"}


def _read_head(file):
    file.seek(0)
    try:
        return file.read(_HEAD_BYTES)
    finally:
        file.seek(0)


def _is_image(file, signature, expected_format):
    if not _read_head(file).startswith(signature):
        return False
    try:
        file.seek(0)
        with Image.open(file) as image:
            if image.format != expected_format:
                return False
            image.verify()
        return True
    except (UnidentifiedImageError, OSError, SyntaxError, ValueError,
            Image.DecompressionBombError):
        return False
    finally:
        file.seek(0)


def _is_ooxml(file, extension):
    try:
        file.seek(0)
        if not zipfile.is_zipfile(file):
            return False
        file.seek(0)
        with zipfile.ZipFile(file) as archive:
            names = archive.namelist()
        return "[Content_Types].xml" in names and any(
            name.startswith(_OOXML_ROOT[extension]) for name in names
        )
    except (zipfile.BadZipFile, OSError, ValueError):
        return False
    finally:
        file.seek(0)


def content_matches_extension(file, extension):
    """True when the file's bytes have the signature its extension claims.

    The file pointer is always left at the start.
    """
    head = _read_head(file)

    if extension == ".pdf":
        return b"%PDF-" in head[:1024]
    if extension == ".png":
        return _is_image(file, _PNG, "PNG")
    if extension in (".jpg", ".jpeg"):
        return _is_image(file, _JPEG, "JPEG")
    if extension in (".doc", ".xls"):
        return head.startswith(_OLE2)
    if extension in _OOXML_ROOT:
        return _is_ooxml(file, extension)
    if extension == ".txt":
        # Plain text has no signature: reject binary data (NUL bytes) unless
        # it starts with a UTF-8/UTF-16 byte-order mark.
        return head.startswith(_UTF_BOMS) or b"\x00" not in head
    return False
