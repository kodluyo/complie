sudo apt update
sudo apt install unzip -y
sudo mkdir -p /complie /tmp/complie_tmp
curl -fsSL "https://github.com/kodluyo/complie/archive/refs/heads/master.zip" -o /tmp/complie.zip
sudo unzip -oq /tmp/complie.zip -d /tmp/complie_tmp
sudo cp -rf /tmp/complie_tmp/*/. /complie/
sudo rm -rf /tmp/complie.zip /tmp/complie_tmp
sudo chmod +x /complie/install/* /complie/build /complie/* /complie/servers/*/*
sudo ln -s /complie/manage /usr/local/bin/manage
sudo mkdir -p /app/.files
sudo mkdir -p /app/.socket
sudo find /complie -type f -exec sed -i 's/\r$//' {} +

# sudo /complie/install/php
# sudo /complie/install/mariadb
# sudo /complie/install/nodejs 24.11.1
# sudo /complie/install/golang 1.20
# sudo /complie/install/certbot
