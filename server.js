const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const path = require('path');

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
    cors: { origin: "*" }
});

const ROOM_PASSWORD = '413162';
const PORT = process.env.PORT || 3000;

// Statik dosyaları serve et
app.use(express.static(path.join(__dirname, 'public')));

// Aktif kullanıcılar
let users = new Map(); // socket.id -> username

io.on('connection', (socket) => {
    console.log('Yeni bağlantı:', socket.id);

    // Odaya katılma
    socket.on('join', (data) => {
        const { username, password } = data;
        
        if (password !== ROOM_PASSWORD) {
            socket.emit('error', 'Geçersiz şifre!');
            return;
        }
        
        if (!username || username.trim() === '') {
            socket.emit('error', 'Kullanıcı adı gerekli!');
            return;
        }
        
        // Kullanıcı ekle
        socket.username = username.trim();
        users.set(socket.id, socket.username);
        socket.join('main-room');
        
        // Katılımcıya başarılı yanıt
        socket.emit('joined', { username: socket.username });
        
        // Tüm odaya sistem mesajı
        io.to('main-room').emit('message', {
            type: 'system',
            text: `${socket.username} odaya katıldı`,
            time: getTime()
        });
        
        // Kullanıcı listesini güncelle
        updateUserList();
        
        console.log(`${socket.username} katıldı. Toplam: ${users.size}`);
    });

    // Mesaj gönderme
    socket.on('chat-message', (data) => {
        if (!socket.username) return;
        
        const message = {
            type: 'text',
            username: socket.username,
            text: data.text,
            time: getTime()
        };
        
        io.to('main-room').emit('message', message);
    });

    // Resim gönderme
    socket.on('image-message', (data) => {
        if (!socket.username) return;
        
        const message = {
            type: 'image',
            username: socket.username,
            imageUrl: data.imageUrl,
            time: getTime()
        };
        
        io.to('main-room').emit('message', message);
    });

    // Yazıyor göstergesi
    socket.on('typing', (isTyping) => {
        if (!socket.username) return;
        
        socket.to('main-room').emit('user-typing', {
            username: socket.username,
            isTyping: isTyping
        });
    });

    // Bağlantı kopunca
    socket.on('disconnect', () => {
        if (socket.username) {
            users.delete(socket.id);
            
            io.to('main-room').emit('message', {
                type: 'system',
                text: `${socket.username} ayrıldı`,
                time: getTime()
            });
            
            updateUserList();
            console.log(`${socket.username} ayrıldı. Kalan: ${users.size}`);
        }
    });
});

function updateUserList() {
    const userList = Array.from(users.values());
    io.to('main-room').emit('user-list', userList);
}

function getTime() {
    return new Date().toLocaleTimeString('tr-TR', { 
        hour: '2-digit', 
        minute: '2-digit' 
    });
}

server.listen(PORT, () => {
    console.log(`🚀 Sunucu çalışıyor: http://localhost:${PORT}`);
    console.log(`🔑 Oda şifresi: ${ROOM_PASSWORD}`);
});