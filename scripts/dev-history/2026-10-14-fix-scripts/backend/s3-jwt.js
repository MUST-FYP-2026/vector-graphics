const fs = require('fs');
const file = 'src/main/java/com/svgplatform/security/JwtAuthenticationFilter.java';
let text = fs.readFileSync(file, 'utf8');

const old = `    private String resolveToken(HttpServletRequest request) {
        String bearer = request.getHeader("Authorization");
        if (StringUtils.hasText(bearer) && bearer.startsWith("Bearer ")) {
            return bearer.substring(7);
        }
        return null;
    }`;

const neu = `    private String resolveToken(HttpServletRequest request) {
        // 1. 优先从 Authorization 头读（普通接口）
        String bearer = request.getHeader("Authorization");
        if (StringUtils.hasText(bearer) && bearer.startsWith("Bearer ")) {
            return bearer.substring(7);
        }
        // 2. SSE 场景：EventSource 不支持自定义 header，改从 query param 读
        String queryToken = request.getParameter("token");
        if (StringUtils.hasText(queryToken)) {
            return queryToken;
        }
        return null;
    }`;

if (!text.includes(old)) { console.log('FAIL: anchor not found'); process.exit(1); }
if (text.includes('queryToken')) { console.log('SKIP: already patched'); process.exit(0); }

text = text.replace(old, neu);
fs.writeFileSync(file, text, 'utf8');
console.log('OK 3/4 JwtAuthenticationFilter supports query param token');
