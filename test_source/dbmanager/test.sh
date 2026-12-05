#!/usr/bin/env bash

sudo /complie/merger path=/complie/test_source/dbmanager/public goal=index.js head="//@ 0 @//"
sudo /complie/manage kill port=80
sudo /complie/build run pass=123 path="/!dbmanager"