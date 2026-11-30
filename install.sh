sudo apt update
sudo apt install curl unzip -y
sudo curl -L -o complie.zip https://github.com/kodluyo/complie/archive/refs/heads/master.zip
sudo unzip -oq complie.zip -d /tmp/complie_tmp
sudo cp -rf /tmp/complie_tmp/*/* /complie/
sudo rm -rf complie.zip /tmp/complie_tmp
sudo chmod +x /complie/install/* /complie/build /complie/run
sudo find /complie -type f -exec sed -i 's/\r$//' {} +


# sudo /complie/install/php
# sudo /complie/install/mariadb
# sudo /complie/install/nodejs 24.11.1
# sudo /complie/install/golang 1.20
# sudo /complie/install/certbot
