# complie
Complier of Topluyo

## Full Install:

```
curl -fsSL https://kodluyo.github.io/complie/full.sh | sh
```

## Install:

```
curl -fsSL https://kodluyo.github.io/complie/download.sh | sh;
sudo /complie/servers/manager/install;
sudo /complie/servers/manager/start;

sudo /complie/install/php
sudo /complie/install/nodejs
sudo /complie/install/golang
sudo /complie/install/mariadb
sudo /complie/install/certbot
```

## Security
Sunucu Kurulumundan Hemen Sonra:

+ SSH Servislerinin kapatılması:
```
#!/bin/bash
systemctl stop ssh
systemctl stop sshd
systemctl mask ssh
systemctl mask sshd
```

## Dil Değişikliği
+ Türkçe Klavye Geçişi:
```
dpkg-reconfigure keyboard-configuration
### Generic 105
### Turkish
### Turkish
### Seçimi
setupcon
```
+ Türkiye Saati
```
timedatectl list-timezones | grep -i "Europe/Istanbul"
```
