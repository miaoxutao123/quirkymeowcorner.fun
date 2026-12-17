#!/usr/bin/env python3
"""加密 / 解密需要密钥才能看的文档。

仓库是公开的，所以需要密钥的内容只以密文入库，明文不进仓库。
格式与 assets/vault/index.html 里浏览器端的解密逻辑对应：
AES-256-GCM，密钥用 PBKDF2-HMAC-SHA256 从口令派生。

用法：
    pip install cryptography
    python tools/vault.py encrypt 明文.md assets/vault/appendix.enc.json
    python tools/vault.py decrypt assets/vault/appendix.enc.json 输出.md

口令从环境变量 VAULT_KEY 读取；没有设置时交互输入（不回显）。
换口令 = 先用旧口令 decrypt 出明文，再用新口令 encrypt 覆盖密文，然后删掉明文。
"""
import base64
import getpass
import json
import os
import sys

from cryptography.hazmat.primitives import hashes
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
from cryptography.hazmat.primitives.kdf.pbkdf2 import PBKDF2HMAC

ITERATIONS = 600_000


def derive(passphrase: str, salt: bytes, iterations: int) -> bytes:
    kdf = PBKDF2HMAC(algorithm=hashes.SHA256(), length=32, salt=salt, iterations=iterations)
    return kdf.derive(passphrase.encode("utf-8"))


def get_key() -> str:
    key = os.environ.get("VAULT_KEY")
    if not key:
        key = getpass.getpass("口令：")
    if len(key) < 12:
        sys.exit("口令太短，至少 12 个字符")
    return key


def encrypt(src: str, dst: str) -> None:
    plain = open(src, "rb").read()
    salt, iv = os.urandom(16), os.urandom(12)
    ct = AESGCM(derive(get_key(), salt, ITERATIONS)).encrypt(iv, plain, None)
    b64 = lambda b: base64.b64encode(b).decode("ascii")
    payload = {"v": 1, "alg": "AES-256-GCM", "kdf": "PBKDF2-SHA256",
               "iter": ITERATIONS, "salt": b64(salt), "iv": b64(iv), "ct": b64(ct)}
    with open(dst, "w", encoding="utf-8") as f:
        json.dump(payload, f)
    print(f"已加密：{dst}")


def decrypt(src: str, dst: str) -> None:
    p = json.load(open(src, encoding="utf-8"))
    d = base64.b64decode
    key = derive(get_key(), d(p["salt"]), int(p["iter"]))
    plain = AESGCM(key).decrypt(d(p["iv"]), d(p["ct"]), None)
    open(dst, "wb").write(plain)
    print(f"已解密：{dst}（用完记得删掉，不要提交明文）")


if __name__ == "__main__":
    if len(sys.argv) != 4 or sys.argv[1] not in ("encrypt", "decrypt"):
        sys.exit(__doc__)
    {"encrypt": encrypt, "decrypt": decrypt}[sys.argv[1]](sys.argv[2], sys.argv[3])
