# 图集、音频和视频

你已有浏览器能访问的媒体地址时，可以用 `gallery`、`audio` 或 `video`。卡片列出来源，用户点加载后才会请求媒体，音视频不会自动播放。只放一张图也可以用 [image][image]，但它进入可视区域附近就可能自动加载。

## 选地址

你可以填不含用户名和密码的 `https://` 或 `http://` 地址，也可以用 `/` 或 `./` 开头的站内资源路径。每个地址最长 2048 字符，不能含空白、反斜杠或控制字符，不接受 `//` 开头的地址、`data:` 或 `file:`。不要把密钥写进链接。

站内路径由浏览器向网站请求，不能直接读取电脑上的文件。你要用外链，资源服务器还得允许跨域访问，浏览器也得支持对应格式。地址通过校验不代表资源能打开。下例假设网站已经提供这些路径，使用时请换成实际地址。

```genui
{
  "components": [
    { "type": "gallery", "title": "录音布置示例", "items": [
      { "src": "/media/desk.jpg", "alt": "桌面上的话筒和支架", "thumbnail": "/media/desk-small.jpg" },
      { "src": "/media/mic.jpg", "alt": "话筒正面的拾音方向标记", "caption": "正面对准说话人" }
    ] },
    { "type": "audio", "title": "试音示例", "src": "/media/check.ogg",
      "waveform": [0, 0.1, 0.8, 0.3, 0], "captions": [{ "time": 0, "text": "开始试音" }] },
    { "type": "video", "title": "安装示例", "src": "/media/setup.mp4",
      "captions": [{ "time": 0, "text": "固定底座" }, { "time": 8.5, "text": "安装话筒" }] }
  ]
}
```

用户可以放大图片、用左右方向键切图，或在播放器加载后点字幕跳转。你没有真实的字幕时间或波形采样值时，省略对应字段。

## 速查

| type | 字段（`?` 表示可选） | 限制 |
| --- | --- | --- |
| 共用 | `title?` | 标题最多 160 字符，所有文字字段去掉首尾空白后不能为空 |
| gallery | `items: [{src, alt, thumbnail?, caption?}]` | 1–24 张。`alt` 限 300 字符，图注限 500 字符，缩略图地址省略时用原图 |
| audio | `src`、`captions?`、`waveform?` | 波形数组含 2–512 个 0 到 1 之间的数，按相等时间间隔排列 |
| video | `src`、`captions?` | 不支持 `waveform` |
| 音视频字幕 | `captions: [{time, text}]` | 1–200 条，`time` 用秒，范围 0–86400，严格递增。每条文字最多 500 字符 |

回到[索引][index]。

[image]: components-technical.md
[index]: ../README.md
