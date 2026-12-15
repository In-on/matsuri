"""GLB を、バイナリを base64 で埋め込んだ glTF(JSON) に変換する（.glb を配信できない環境向け）。"""
import base64, json, struct, sys
src, dst = sys.argv[1], sys.argv[2]
data = open(src, 'rb').read()
assert data[:4] == b'glTF'
off = 12; doc = None; binchunk = b''
while off < len(data):
    ln, typ = struct.unpack('<I4s', data[off:off + 8]); chunk = data[off + 8:off + 8 + ln]; off += 8 + ln
    if typ == b'JSON': doc = json.loads(chunk)
    elif typ == b'BIN\x00': binchunk = chunk
doc['buffers'][0]['uri'] = 'data:application/octet-stream;base64,' + base64.b64encode(binchunk).decode()
open(dst, 'w').write(json.dumps(doc, separators=(',', ':')))
